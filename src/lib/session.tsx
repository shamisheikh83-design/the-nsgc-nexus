import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { Backend, BackendMode, Lookups } from "./backend";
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
  const [memberId, setMemberId] = useState<string | null>(null);
  const [sbMember, setSbMember] = useState<Member | null>(null);
  const [authEmail, setAuthEmail] = useState<string | null>(null);
  const [canClaimAdmin, setCanClaimAdmin] = useState(false);
  const v = useDBVersion();

  // 1. choose the backend: Supabase when the schema is applied, otherwise the local store
  useEffect(() => {
    let off = false;
    (async () => {
      getDB();
      const forced = window.localStorage.getItem(BACKEND_KEY);
      if (forced !== "local") {
        try {
          const { supabaseBackend, sb } = await import("./backend-supabase");
          const probe = await Promise.race([
            sb.from("tasks").select("id").limit(1),
            new Promise<{ error: { message: string } }>((r) =>
              setTimeout(() => r({ error: { message: "timeout" } }), 6000),
            ),
          ]);
          if (!off && !probe.error) {
            setBackend(supabaseBackend);
            setMode("supabase");
            const { data } = await sb.auth.getSession();
            if (!off) await loadMember(sb, data.session?.user ?? null);
            sb.auth.onAuthStateChange((_e, session) => {
              if (!off) void loadMember(sb, session?.user ?? null);
            });
            if (!off) setReady(true);
            return;
          }
        } catch {
          /* Supabase not reachable or not configured: stay local */
        }
      }
      if (off) return;
      setBackend(localBackend);
      setMode("local");
      setMemberId(window.localStorage.getItem(SESSION_KEY));
      setReady(true);
    })();
    return () => {
      off = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function loadMember(
    sb: import("@supabase/supabase-js").SupabaseClient,
    user: { id: string; email?: string | null } | null,
  ) {
    if (!user) {
      setSbMember(null);
      setAuthEmail(null);
      setCanClaimAdmin(false);
      return;
    }
    setAuthEmail(user.email ?? "");
    await sb.rpc("link_my_account");
    const r = await sb
      .from("team_members")
      .select("*")
      .eq("user_id", user.id)
      .eq("is_active", true)
      .maybeSingle();
    setSbMember((r.data as Member | null) ?? null);
    if (!r.data) {
      const admins = await sb
        .from("team_members")
        .select("id", { count: "exact", head: true })
        .eq("access", "super_user")
        .not("user_id", "is", null);
      setCanClaimAdmin((admins.count ?? 1) === 0);
    } else setCanClaimAdmin(false);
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
            role: effectiveTier(member.access, member.role),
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
        await loadMember(sb, u);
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
