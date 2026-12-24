import { keepPreviousData, useQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useState } from "react";
import { toast } from "sonner";
import type { SupabaseClient } from "@supabase/supabase-js";
import { friendly } from "./backend-supabase";
import { diffDays, startOfMonth, startOfWeek } from "./dates";
import { useSession } from "./session";

/** Data access for the PMS modules (projects, time, attendance, evaluations, ...). Rules are enforced by the database. */
export type Row = Record<string, unknown> & { id: string };
type Res = { data: unknown; error: { message: string; code?: string } | null };

export async function pmsClient(): Promise<SupabaseClient> {
  return (await import("./backend-supabase")).sb;
}
export async function must<T>(p: PromiseLike<Res>): Promise<T> {
  const r = await p;
  if (r.error) throw new Error(friendly(r.error));
  return r.data as T;
}

/** Read rows. `key` must describe everything `build` depends on. */
export function usePms<T = Row[]>(
  key: readonly unknown[],
  build: (sb: SupabaseClient) => PromiseLike<Res>,
  enabled = true,
) {
  const { scope, mode } = useSession();
  return useQuery({
    queryKey: ["pms", scope?.memberId, scope?.role, ...key],
    queryFn: async () => must<T>(build(await pmsClient())),
    enabled: enabled && !!scope && mode === "supabase",
    placeholderData: keepPreviousData,
  });
}

/** Run a change, refresh everything that may show it, and report the outcome. */
export function useSave() {
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const run = useCallback(
    async (fn: (sb: SupabaseClient) => PromiseLike<Res>, done?: string): Promise<boolean> => {
      setBusy(true);
      try {
        await must(fn(await pmsClient()));
        await Promise.all([
          qc.invalidateQueries({ queryKey: ["pms"] }),
          qc.invalidateQueries({ queryKey: ["data"] }),
        ]);
        if (done) toast.success(done);
        return true;
      } catch (e) {
        toast.error(e instanceof Error ? e.message : "Could not save.");
        return false;
      } finally {
        setBusy(false);
      }
    },
    [qc],
  );
  return { run, busy };
}

/** An update/delete that the access rules filter out changes 0 rows without an error; this makes it one. */
export const one = (p: PromiseLike<Res>): PromiseLike<Res> =>
  Promise.resolve(p).then((r) =>
    !r.error && Array.isArray(r.data) && r.data.length === 0
      ? { data: null, error: { message: "You don't have permission to do that." } }
      : r,
  );
export const upsertRow =
  (table: string, row: Record<string, unknown>, id?: string) => (sb: SupabaseClient) =>
    id
      ? one(sb.from(table).update(row).eq("id", id).select("id"))
      : (sb.from(table).insert(row) as unknown as PromiseLike<Res>);
export const deleteRow = (table: string, id: string) => (sb: SupabaseClient) =>
  one(sb.from(table).delete().eq("id", id).select("id"));

export const MODULES = [
  ["time", "Time tracking"],
  ["attendance", "Attendance"],
  ["evaluations", "Evaluations"],
  ["reviews", "Management reviews"],
  ["reports", "Written reports"],
  ["events", "Calendar events"],
  ["checklists", "Checklists"],
  ["voice", "Voice notes"],
] as const;
export type ModuleKey = (typeof MODULES)[number][0];

/** Extra delete rights given by the Super User. */
export function useMayDelete() {
  const { scope } = useSession();
  const q = usePms<{ can_delete: string[] }[]>(["my-delete"], (sb) =>
    sb.from("member_permissions").select("can_delete").eq("member_id", scope!.memberId),
  );
  return (area: string) =>
    scope?.role !== "guest" && (q.data?.[0]?.can_delete ?? []).includes(area);
}

export function useHiddenModules(): Set<string> {
  const { scope } = useSession();
  const q = usePms<{ hidden_modules: string[] }[]>(["my-perms"], (sb) =>
    sb.from("member_permissions").select("hidden_modules").eq("member_id", scope!.memberId),
  );
  return new Set(scope?.role === "admin" ? [] : (q.data?.[0]?.hidden_modules ?? []));
}

export interface ProjectStat {
  project_id: string;
  total: number;
  closed: number;
  overdue: number;
  hours: number;
}
/** Automatic progress = closed tasks / all tasks; otherwise the number typed in. */
export function projectProgress(
  p: { auto_progress?: boolean; progress?: number },
  s?: Pick<ProjectStat, "total" | "closed">,
) {
  if (p.auto_progress === false) return p.progress ?? 0;
  return s && s.total > 0 ? Math.round((s.closed / s.total) * 100) : 0;
}

export interface ChecklistItem {
  title: string;
  done: boolean;
}
/** Daily / weekly / monthly lists start fresh in a new day, week or month. */
export function checklistNeedsReset(kind: string, lastReset: string, today: string): boolean {
  if (diffDays(today, lastReset) <= 0) return false;
  if (kind === "daily") return true;
  if (kind === "weekly") return startOfWeek(today) !== startOfWeek(lastReset);
  if (kind === "monthly") return startOfMonth(today) !== startOfMonth(lastReset);
  return false;
}
export const pkr = (n: unknown) =>
  n === null || n === undefined || n === "" ? "—" : `PKR ${Number(n).toLocaleString("en-PK")}`;
export const titleCase = (s: string) => s.replace(/_/g, " ").replace(/^\w/, (c) => c.toUpperCase());
/** Every day a calendar event covers, limited to the visible range. */
export const eventOn = (e: { event_date: string; end_date: string | null }, day: string) =>
  e.event_date <= day && (e.end_date ?? e.event_date) >= day;
