import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { Backend, BackendMode, Lookups } from "./backend";
import { readAnswer, retryDelay, within } from "./connect";
import { localBackend } from "./backend-local";
import { byId, getDB, getVersion, subscribe } from "./store";
import { effectiveTier, type Member, type Scope, type Settings } from "./types";

const SESSION_KEY = "ops.session";
const PREF_KEY = "ops.prefs.";
const BACKEND_KEY = "ops.backend";

export function useDBVersion() {
  return useSyncExternalStore(subscribe, getVersion, () => 0);
}

const EMPTY_SETTINGS: Settings = {
  task_code_prefix: "T-",
  next_task_number: 1,
  due_soon_days: 7,
  stale_update_days: 14,
  long_pending_days: 60,
};
function derive(d: Lookups | undefined, v: number) {
  const active = <T extends { is_active: boolean; sort_order?: number }>(a: T[]) =>
    a.filter((x) => x.is_active).sort((x, y) => (x.sort_order ?? 0) - (y.sort_order ?? 0));
  return {
    companies: d ? active(d.companies) : [],
    projects: d ? active(d.projects ?? []) : [],
    allProjects: d?.projects ?? [],
    categories: d ? active(d.categories) : [],
    statuses: d ? active(d.statuses) : [],
    priorities: d ? d.priorities.filter((p) => p.is_active).sort((a, b) => a.rank - b.rank) : [],
    members: d ? d.members.filter((m) => m.is_active) : [],
    allCompanies: d?.companies ?? [],
    allCategories: d?.categories ?? [],
    allStatuses: d?.statuses ?? [],
    allPriorities: d?.priorities ?? [],
    allMembers: d?.members ?? [],
    settings: d?.settings ?? EMPTY_SETTINGS,
    loaded: !!d,
    v,
  };
}
/** Reference data (companies, categories, statuses, people, settings), from whichever backend is active. */
export function useLookups() {
  const { backend, mode } = useSession();
  const v = useDBVersion();
  const q = useQuery({
    queryKey: ["data", "lookups", mode],
    queryFn: () => backend.lookups(),
    enabled: mode === "supabase",
    staleTime: 5000,
    placeholderData: keepPreviousData,
  });
  return useMemo(() => {
    if (mode === "local") {
      const d = getDB();
      return derive(
        {
          companies: d.companies,
          projects: d.projects,
          categories: d.categories,
          priorities: d.priorities,
          statuses: d.statuses,
          members: d.members,
          settings: d.settings,
        },
        v,
      );
    }
    return derive(q.data, q.dataUpdatedAt);
  }, [mode, v, q.data, q.dataUpdatedAt]);
}

interface Session {
  /** false until the backend has been chosen and any saved sign-in restored */
  ready: boolean;
  /** how often the database did not answer while opening the app; 0 when all is well */
  trouble: number;
  retryNow: () => void;
  mode: BackendMode | "checking";
  backend: Backend;
  member: Member | null;
  scope: Scope | null;
  /** Supabase only: signed in, but not linked to a team member yet. */
  authEmail: string | null;
  canClaimAdmin: boolean;
  signIn: (id: string) => void;
  signInWithPassword: (email: string, password: string) => Promise<string | null>;
  signUp: (email: string, password: string) => Promise<string | null>;
  claimAdmin: (shortCode: string) => Promise<string | null>;
  signOut: () => void;
}
const noop = async () => null;
const Ctx = createContext<Session>({
  ready: false,
  trouble: 0,
  retryNow: () => {},
  mode: "checking",
  backend: localBackend,
  member: null,
  scope: null,
  authEmail: null,
  canClaimAdmin: false,
  signIn: () => {},
  signInWithPassword: noop,
  signUp: noop,
  claimAdmin: noop,
  signOut: () => {},
});
export const useSession = () => useContext(Ctx);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [mode, setMode] = useState<Session["mode"]>("checking");
  const [backend, setBackend] = useState<Backend>(localBackend);
  const [ready, setReady] = useState(false);
  const [trouble, setTrouble] = useState(0);
  const [memberId, setMemberId] = useState<string | null>(null);
  const [sbMember, setSbMember] = useState<Member | null>(null);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [canClaimAdmin, setCanClaimAdmin] = useState(false);
  const v = useDBVersion();

  /** the login whose team member is loaded */
  const loadedFor = useRef<string | null>(null);
  const wake = useRef<() => void>(() => {});
  const retryNow = useCallback(() => wake.current(), []);

  // Choose the backend and restore the sign-in. A database that doesn't answer is asked again until it does:
  // falling back to the local mode would show an old sign-in screen, and keep new work in this browser only.
  useEffect(() => {
    let off = false;
    let stop: (() => void) | undefined;
    const goLocal = () => {
      setBackend(localBackend);
      setMode("local");
      setMemberId(window.localStorage.getItem(SESSION_KEY));
      setReady(true);
    };
    /** true when done; throws when the database is out of reach */
    const connect = async () => {
      const { supabaseBackend, sb } = await import("./backend-supabase");
      const s = await within(sb.auth.getSession(), 10000);
      if (s.error?.name === "AuthRetryableFetchError") throw s.error;
      let user = s.data.session?.user ?? null;
      const answer = readAnswer(await within(sb.from("tasks").select("id").limit(1), 10000));
      if (off) return;
      if (answer === "local") return goLocal();
      if (answer === "retry") throw new Error("no answer");
      if (answer === "sign-in") {
        const r = await within(sb.auth.refreshSession(), 10000);
        if (r.error?.name === "AuthRetryableFetchError") throw r.error;
        if (r.error) await sb.auth.signOut({ scope: "local" });
        user = r.error ? null : (r.data.session?.user ?? null);
      }
      await within(loadMember(sb, user), 15000);
      if (off) return;
      setBackend(supabaseBackend);
      setMode("supabase");
      setReady(true);
      setTrouble(0);
      if (stop) return;
      const { data } = sb.auth.onAuthStateChange((event, session) => {
        const next = session?.user ?? null;
        if (off || (next && next.id === loadedFor.current && event !== "USER_UPDATED")) return;
        // not inside the callback: the library holds its lock there
        setTimeout(() => {
          within(loadMember(sb, next), 5000).catch(() => {
            if (off || !next || loadedFor.current === next.id) return;
            setTrouble(1);
            setReady(false);
            void start();
          });
        }, 0);
      });
      stop = () => data.subscription.unsubscribe();
    };
    const start = async () => {
      // somebody who waits longer than this is told why
      const tell = setTimeout(() => !off && setTrouble((t) => t || 1), 4000);
      for (let tries = 1; !off; tries++) {
        const woken = new Promise<"again">((go) => (wake.current = () => go("again")));
        try {
          // "Try now", or the internet coming back, starts a new attempt even while one is waiting
          if ((await Promise.race([connect(), woken])) === "again") continue;
          clearTimeout(tell);
          return;
        } catch {
          if (off) return;
          setTrouble(tries);
          const pause = new Promise((go) => setTimeout(go, retryDelay(tries)));
          await Promise.race([pause, woken]);
        }
      }
    };
    getDB();
    if (window.localStorage.getItem(BACKEND_KEY) === "local") goLocal();
    else void start();
    const online = () => wake.current();
    window.addEventListener("online", online);
    return () => {
      off = true;
      stop?.();
      window.removeEventListener("online", online);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Loads the team member of a login. Throws when the database can't be reached, and then changes nothing. */
  async function loadMember(
    sb: import("@supabase/supabase-js").SupabaseClient,
    user: { id: string; email?: string | null } | null,
  ) {
    if (!user) {
      loadedFor.current = null;
      setSbMember(null);
      setAuthEmail(null);
      setCanClaimAdmin(false);
      return;
    }
    await sb.rpc("link_my_account");
    const r = await sb
      .from("team_members")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();
    if (r.error) throw new Error(r.error.message);
    const open = r.data ? null : await sb.rpc("admin_unclaimed");
    if (open?.error) throw new Error(open.error.message);
    loadedFor.current = user.id;
    setSbMember((r.data as Member | null) ?? null);
    setCanClaimAdmin(open?.data === true);
    setAuthEmail(user.email ?? "");
  }

  const localMember = useMemo(() => {
    if (mode !== "local" || !memberId) return null;
    const m = byId(getDB().members, memberId);
    return m && m.is_active && m.user_id ? m : null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, memberId, v]);
  const member = mode === "supabase" ? sbMember : localMember;
  const scope = useMemo<Scope | null>(
    () =>
      member
        ? {
            role: effectiveTier(member.access),
            access: member.access ?? "member",
            memberId: member.id,
          }
        : null,
    [member],
  );

  const signIn = useCallback((id: string) => {
    window.localStorage.setItem(SESSION_KEY, id);
    setMemberId(id);
  }, []);
  const withSb = useCallback(
    async <T,>(fn: (sb: import("@supabase/supabase-js").SupabaseClient) => Promise<T>) => {
      const { sb } = await import("./backend-supabase");
      return fn(sb);
    },
    [],
  );
  const signInWithPassword = useCallback(
    async (email: string, password: string) =>
      withSb(async (sb) => {
        const r = await sb.auth.signInWithPassword({ email, password });
        return r.error ? r.error.message : null;
      }),
    [withSb],
  );
  const signUp = useCallback(
    async (email: string, password: string) =>
      withSb(async (sb) => {
        const r = await sb.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: window.location.origin },
        });
        if (r.error) return r.error.message;
        return r.data.session ? null : "Check your email to confirm the account, then sign in.";
      }),
    [withSb],
  );
  const claimAdmin = useCallback(
    async (code: string) =>
      withSb(async (sb) => {
        const r = await sb.rpc("claim_admin", { p_short_code: code });
        if (r.error) return r.error.message;
        const u = (await sb.auth.getUser()).data.user;
        try {
          await loadMember(sb, u);
        } catch {
          return "The profile is yours, but it could not be loaded. Refresh the page.";
        }
        return null;
      }),
    [withSb],
  );
  const signOut = useCallback(() => {
    if (mode === "supabase") void withSb((sb) => sb.auth.signOut());
    else {
      window.localStorage.removeItem(SESSION_KEY);
      setMemberId(null);
    }
  }, [mode, withSb]);

  const value = useMemo(
    () => ({
      ready,
      trouble,
      retryNow,
      mode,
      backend,
      member,
      scope,
      authEmail,
      canClaimAdmin,
      signIn,
      signInWithPassword,
      signUp,
      claimAdmin,
      signOut,
    }),
    [
      ready,
      trouble,
      retryNow,
      mode,
      backend,
      member,
      scope,
      authEmail,
      canClaimAdmin,
      signIn,
      signInWithPassword,
      signUp,
      claimAdmin,
      signOut,
    ],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

/* Per-user preferences (columns, density, last category, recent assignees) */
export interface Prefs {
  columns: string[];
  density: "comfortable" | "compact";
  lastCategory?: string;
  recentAssignees: string[];
  /** Dashboard card order/sizes and style (per user, saved on this device) */
  dashLayout?: { order?: string[]; sizes?: Record<string, { w: number; h: number | null }> };
  dashStyle?: string;
  /** the same two choices for the cards of Reports, Charts & tables */
  reportLayout?: Prefs["dashLayout"];
  reportStyle?: string;
}
export const ALL_COLUMNS = [
  "code",
  "task",
  "category",
  "company",
  "assignee",
  "priority",
  "status",
  "latest",
  "due",
  "flag",
  "days",
] as const;
const DEFAULT_PREFS: Prefs = {
  columns: [...ALL_COLUMNS],
  density: "comfortable",
  recentAssignees: [],
};
export function loadPrefs(id: string | undefined): Prefs {
  if (!id || typeof window === "undefined") return DEFAULT_PREFS;
  try {
    return { ...DEFAULT_PREFS, ...JSON.parse(window.localStorage.getItem(PREF_KEY + id) ?? "{}") };
  } catch {
    return DEFAULT_PREFS;
  }
}
export function usePrefs() {
  const { member } = useSession();
  const [prefs, setPrefs] = useState<Prefs>(DEFAULT_PREFS);
  useEffect(() => {
    setPrefs(loadPrefs(member?.id));
  }, [member?.id]);
  const update = useCallback(
    (patch: Partial<Prefs>) => {
      setPrefs((p) => {
        const n = { ...p, ...patch };
        if (member) window.localStorage.setItem(PREF_KEY + member.id, JSON.stringify(n));
        return n;
      });
    },
    [member],
  );
  return [prefs, update] as const;
}
export function rememberUse(
  memberId: string | undefined,
  patch: { category?: string; assignee?: string },
) {
  if (!memberId) return;
  const p = loadPrefs(memberId);
  if (patch.category) p.lastCategory = patch.category;
  if (patch.assignee)
    p.recentAssignees = [
      patch.assignee,
      ...p.recentAssignees.filter((x) => x !== patch.assignee),
    ].slice(0, 6);
  window.localStorage.setItem(PREF_KEY + memberId, JSON.stringify(p));
}
