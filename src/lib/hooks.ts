import {
  keepPreviousData,
  useQuery,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query";
import type { Backend } from "./backend";
import { todayPK } from "./dates";
import * as Q from "./queries";
import { useSession } from "./session";
import type { Scope, SortKey, TaskFilters, TaskView } from "./types";

export const DATA = "data";
export const invalidateData = (qc: QueryClient) => qc.invalidateQueries({ queryKey: [DATA] });

function useBe() {
  const { scope, backend, mode, ready } = useSession();
  return {
    scope,
    be: backend,
    k: [mode, scope?.role, scope?.memberId] as const,
    on: ready && !!scope && mode !== "checking",
  };
}
/** Shared by every aggregate: the tasks the user may see, reference data, and today's date in Asia/Karachi. */
async function ctxFor(
  qc: QueryClient,
  be: Backend,
  scope: Scope,
  k: readonly unknown[],
): Promise<Q.Ctx> {
  const [views, d] = await Promise.all([
    qc.fetchQuery({
      queryKey: [DATA, "views", ...k],
      queryFn: () => be.allViews(scope),
      staleTime: 2000,
    }),
    be.lookups(),
  ]);
  return { views, d, today: todayPK(), me: scope.memberId };
}

export function useTasks(
  filters: TaskFilters,
  sort: SortKey,
  dir: "asc" | "desc",
  page: number,
  pageSize = 50,
) {
  const { scope, be, k, on } = useBe();
  return useQuery({
    queryKey: [DATA, "tasks", ...k, filters, sort, dir, page, pageSize],
    queryFn: () => be.listTasks(scope!, filters, { sort, dir, page, pageSize }),
    enabled: on,
    placeholderData: keepPreviousData,
  });
}
export function useTask(code: string) {
  const { scope, be, k, on } = useBe();
  return useQuery({
    queryKey: [DATA, "task", ...k, code],
    queryFn: () => be.getTask(scope!, code),
    enabled: on,
  });
}
export function useTimeline(taskId: string | undefined) {
  const { scope, be, k, on } = useBe();
  return useQuery({
    queryKey: [DATA, "timeline", ...k, taskId],
    queryFn: () => be.feed(scope!, taskId),
    enabled: on && !!taskId,
  });
}
export function useSubtasks(taskId: string | undefined) {
  const { scope, be, k, on } = useBe();
  return useQuery({
    queryKey: [DATA, "subtasks", ...k, taskId],
    queryFn: () => be.listSubtasks(scope!, taskId!),
    enabled: on && !!taskId,
  });
}
/** Subtasks assigned to the signed-in person. */
export function useMySubtasks() {
  const { scope, be, k, on } = useBe();
  return useQuery({
    queryKey: [DATA, "mysubtasks", ...k],
    queryFn: () => be.mySubtasks(scope!),
    enabled: on,
  });
}
export function useFeed() {
  const { scope, be, k, on } = useBe();
  return useQuery({ queryKey: [DATA, "feed", ...k], queryFn: () => be.feed(scope!), enabled: on });
}
export function useDashboard(f: Q.DashFilters) {
  const qc = useQueryClient();
  const { scope, be, k, on } = useBe();
  return useQuery({
    queryKey: [DATA, "dash", ...k, f],
    queryFn: async () =>
      be.dashboard ? be.dashboard(scope!, f) : Q.dashboard(await ctxFor(qc, be, scope!, k), f),
    enabled: on,
    placeholderData: keepPreviousData,
  });
}
/** Every task this person may see, with the lists it links to. Feeds the Work Tree and the Companies page. */
export function useAllTasks() {
  const qc = useQueryClient();
  const { scope, be, k, on } = useBe();
  return useQuery({
    queryKey: [DATA, "alltasks", ...k],
    queryFn: () => ctxFor(qc, be, scope!, k),
    enabled: on,
    placeholderData: keepPreviousData,
  });
}
export function useCategoryStats(id: string) {
  const qc = useQueryClient();
  const { scope, be, k, on } = useBe();
  return useQuery({
    queryKey: [DATA, "catstats", ...k, id],
    queryFn: async () => Q.categoryStats(await ctxFor(qc, be, scope!, k), id),
    enabled: on,
  });
}
export function useCategoryCounts() {
  const qc = useQueryClient();
  const { scope, be, k, on } = useBe();
  return useQuery({
    queryKey: [DATA, "catcounts", ...k],
    queryFn: async () => Q.categoryOpenCounts(await ctxFor(qc, be, scope!, k)),
    enabled: on,
  });
}
export function useMyOverdue() {
  const qc = useQueryClient();
  const { scope, be, k, on } = useBe();
  return useQuery({
    queryKey: [DATA, "myoverdue", ...k],
    queryFn: async () => Q.myOverdueCount(await ctxFor(qc, be, scope!, k), scope!.memberId),
    enabled: on,
  });
}
export function useMyTasks(extra: TaskFilters) {
  const qc = useQueryClient();
  const { scope, be, k, on } = useBe();
  return useQuery({
    queryKey: [DATA, "my", ...k, extra],
    queryFn: async () => Q.myTasks(await ctxFor(qc, be, scope!, k), scope!.memberId, extra),
    enabled: on,
  });
}
export function useCalendar(from: string, to: string, f: Q.CalFilters) {
  const qc = useQueryClient();
  const { scope, be, k, on } = useBe();
  return useQuery({
    queryKey: [DATA, "cal", ...k, from, to, f],
    queryFn: async () => Q.calendarTasks(await ctxFor(qc, be, scope!, k), from, to, f),
    enabled: on,
    placeholderData: keepPreviousData,
  });
}
export function useReport(f: Q.ReportFilters) {
  const qc = useQueryClient();
  const { scope, be, k, on } = useBe();
  return useQuery({
    queryKey: [DATA, "report", ...k, f],
    queryFn: async () => Q.reportData(await ctxFor(qc, be, scope!, k), f),
    enabled: on,
    placeholderData: keepPreviousData,
  });
}

export { useQueryClient };
export type { TaskView };
