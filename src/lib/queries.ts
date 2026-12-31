import { addDays, addMonths, endOfMonth, startOfMonth, todayPK, monthLabel } from "./dates";
import { allViews, getDB, matchesFilters, sortViews, defaultSort } from "./store";
import { BANDS } from "./types";
import type {
  BandKey,
  Category,
  Company,
  Member,
  Priority,
  Project,
  Scope,
  Settings,
  Subtask,
  Status,
  TaskFilters,
  TaskView,
} from "./types";

/** Reference data every aggregate needs. The local DB and the Supabase backend both provide it. */
export interface Lookups {
  companies: Company[];
  projects: Project[];
  categories: Category[];
  priorities: Priority[];
  statuses: Status[];
  members: Member[];
  settings: Settings;
}
/** Everything an aggregate needs: the tasks the user may see, reference data, and "today" in Asia/Karachi. */
export interface Ctx {
  views: TaskView[];
  d: Lookups;
  today: string;
  /** the signed-in team member (for "assigned to me") */
  me?: string;
}

export interface AgeingRow {
  group: string;
  /** the team member the rows are responsible to; null = not set; absent on the Total row */
  groupId?: string | null;
  bands: Record<BandKey, number>;
  total: number;
}
/** Open tasks by days since raised, one row per person others are responsible to, then "Not set", then Total. */
export function ageingRows(members: Member[], open: TaskView[]): AgeingRow[] {
  const bandsOf = (rows: TaskView[]) =>
    Object.fromEntries(
      BANDS.map((b) => [b.key, rows.filter((t) => t.ageing_band === b.key).length]),
    ) as Record<BandKey, number>;
  const targets = members
    .filter((m) => m.is_active && members.some((x) => x.is_active && x.responsible_to_id === m.id))
    .sort((a, b) => a.full_name.localeCompare(b.full_name));
  const out: AgeingRow[] = targets.map((m) => {
    const rows = open.filter((t) => t.responsible_to_id === m.id);
    return { group: m.full_name, groupId: m.id, bands: bandsOf(rows), total: rows.length };
  });
  const none = open.filter((t) => !t.responsible_to_id);
  if (none.length || !out.length)
    out.push({ group: "Not set", groupId: null, bands: bandsOf(none), total: none.length });
  out.push({ group: "Total", bands: bandsOf(open), total: open.length });
  return out;
}
export const localCtx = (scope: Scope): Ctx => ({
  me: scope.memberId,
  views: allViews(scope),
  d: getDB(),
  today: todayPK(),
});

/* Dashboard filters ------------------------------------------------- */
export interface DashFilters {
  companyId?: string;
  assigneeId?: string;
  categoryId?: string;
  priorityId?: string;
  statusIds?: string[];
  dateField?: "raised" | "due" | "closed";
  from?: string;
  to?: string;
}
export function dashToTaskFilters(f: DashFilters): TaskFilters {
  const t: TaskFilters = {
    companyId: f.companyId,
    assigneeId: f.assigneeId,
    categoryId: f.categoryId,
    priorityId: f.priorityId,
    statusIds: f.statusIds?.length ? f.statusIds : undefined,
  };
  const field = f.dateField ?? "raised";
  if (field === "raised") {
    t.raisedFrom = f.from;
    t.raisedTo = f.to;
  }
  if (field === "due") {
    t.dueFrom = f.from;
    t.dueTo = f.to;
  }
  if (field === "closed") {
    t.closedFrom = f.from;
    t.closedTo = f.to;
  }
  return t;
}

export interface AttentionGroup {
  key: string;
  label: string;
  count: number;
  items: TaskView[];
  figure: (t: TaskView) => string;
}
/** Tasks of one company or project. `open` leaves out In Progress, as on the team member cards. */
export interface GroupCount {
  id: string;
  open: number;
  inProgress: number;
  closed: number;
  overdue: number;
  total: number;
}
export function groupCount(id: string, x?: Partial<Omit<GroupCount, "id" | "total">>): GroupCount {
  const open = Number(x?.open ?? 0),
    inProgress = Number(x?.inProgress ?? 0),
    closed = Number(x?.closed ?? 0);
  return {
    id,
    open,
    inProgress,
    closed,
    overdue: Number(x?.overdue ?? 0),
    total: open + inProgress + closed,
  };
}
export function dashboard(ctx: Ctx, f: DashFilters) {
  const { d, today } = ctx;
  const base = ctx.views.filter((t) => matchesFilters(t, dashToTaskFilters(f), today));
  const open = base.filter((t) => t.state === "Open");
  const closed = base.filter((t) => t.state === "Closed");
  const within30 = closed.filter((t) => t.closed_on! >= addDays(today, -30));
  const kpis = {
    open: open.length,
    mine: open.filter((t) => t.assigned_to_id === ctx.me).length,
    overdue: open.filter((t) => t.flag === "Overdue").length,
    noDue: open.filter((t) => t.flag === "Set Due Date").length,
    closed30: within30.length,
    closedAll: closed.length,
  };
  // one summary per team member: Open (not started, pending, waiting, on hold), In Progress, Closed
  const members = d.members
    .filter((m) => m.is_active)
    .sort((a, b) => a.full_name.localeCompare(b.full_name))
    .map((m) => {
      const mine = base.filter((t) => t.assigned_to_id === m.id);
      const inProgress = mine.filter(
        (t) => t.state === "Open" && t.status_key === "in_progress",
      ).length;
      const openOther = mine.filter(
        (t) => t.state === "Open" && t.status_key !== "in_progress",
      ).length;
      const closedN = mine.filter((t) => t.state === "Closed").length;
      return {
        id: m.id,
        open: openOther,
        inProgress,
        closed: closedN,
        total: openOther + inProgress + closedN,
        // projects led by this person, and subtasks still open that are assigned to them
        projects: (d.projects ?? []).filter((p) => p.is_active && p.assigned_to_id === m.id).length,
        subtasks: ((d as { subtasks?: Subtask[] }).subtasks ?? []).filter(
          (x) => x.assigned_to_id === m.id && !x.is_done,
        ).length,
      };
    });
  // the same counts for each company and each running project
  const count = (id: string, rows: TaskView[]): GroupCount => {
    const n = (keep: (t: TaskView) => boolean) => rows.filter(keep).length;
    return groupCount(id, {
      open: n((t) => t.state === "Open" && t.status_key !== "in_progress"),
      inProgress: n((t) => t.state === "Open" && t.status_key === "in_progress"),
      closed: n((t) => t.state === "Closed"),
      overdue: n((t) => t.flag === "Overdue"),
    });
  };
  const companies = d.companies
    .filter((c) => c.is_active)
    .map((c) =>
      count(
        c.id,
        base.filter((t) => t.company_id === c.id),
      ),
    );
  const projects = (d.projects ?? [])
    .filter((p) => p.is_active)
    .map((p) =>
      count(
        p.id,
        base.filter((t) => t.project_id === p.id),
      ),
    );
  const categories = d.categories
    .filter((c) => c.is_active)
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((c) => {
      const o = open.filter((t) => t.category_id === c.id).length;
      const cl = closed.filter((t) => t.category_id === c.id).length;
      return { category: c, open: o, closed: cl, total: o + cl };
    });
  const ageing = ageingRows(d.members, open);
  const sorted = (rows: TaskView[], cmp: (a: TaskView, b: TaskView) => number) =>
    [...rows].sort(cmp);
  const mk = (
    key: string,
    label: string,
    rows: TaskView[],
    cmp: (a: TaskView, b: TaskView) => number,
    figure: (t: TaskView) => string,
  ): AttentionGroup => ({
    key,
    label,
    count: rows.length,
    items: sorted(rows, cmp).slice(0, 5),
    figure,
  });
  const overdueDays = (t: TaskView) =>
    Math.max(0, Math.round((Date.parse(today) - Date.parse(t.due_date!)) / 86400000));
  const attention: AttentionGroup[] = [
    mk(
      "overdue",
      "Overdue",
      open.filter((t) => t.flag === "Overdue"),
      (a, b) => (a.due_date! < b.due_date! ? -1 : 1),
      (t) => `${overdueDays(t)}d overdue`,
    ),
    mk(
      "soon",
      `Due within ${d.settings.due_soon_days} days`,
      open.filter((t) => t.flag === "Due This Week"),
      (a, b) => (a.due_date! < b.due_date! ? -1 : 1),
      (t) =>
        t.due_date === today
          ? "due today"
          : `due ${t.due_date!.slice(8)}-${t.due_date!.slice(5, 7)}`,
    ),
    mk(
      "high",
      "High-priority open",
      open.filter((t) => t.priority_rank === 1),
      defaultSort,
      (t) => t.flag,
    ),
    mk(
      "nodue",
      "No due date",
      open.filter((t) => t.flag === "Set Due Date"),
      (a, b) => b.days_open - a.days_open,
      (t) => `${t.days_open}d open`,
    ),
    mk(
      "stale",
      `No update in ${d.settings.stale_update_days}+ days`,
      open.filter((t) => t.is_stale),
      (a, b) =>
        (a.latest_update_at ?? a.created_at) < (b.latest_update_at ?? b.created_at) ? -1 : 1,
      (t) =>
        `${Math.round((Date.parse(today) - Date.parse((t.latest_update_at ?? t.created_at).slice(0, 10))) / 86400000)}d quiet`,
    ),
    mk(
      "long",
      `Open longer than ${d.settings.long_pending_days} days`,
      open.filter((t) => t.is_long_pending),
      (a, b) => b.days_open - a.days_open,
      (t) => `${t.days_open}d open`,
    ),
  ];
  return { kpis, members, companies, projects, categories, ageing, attention, today };
}

export type DashboardData = ReturnType<typeof dashboard>;

export function categoryStats(ctx: Ctx, categoryId: string) {
  const rows = ctx.views.filter((t) => t.category_id === categoryId);
  const open = rows.filter((t) => t.state === "Open");
  return {
    open: open.length,
    overdue: open.filter((t) => t.flag === "Overdue").length,
    closed: rows.length - open.length,
  };
}
export function categoryOpenCounts(ctx: Ctx) {
  const m: Record<string, number> = {};
  for (const t of ctx.views) if (t.state === "Open") m[t.category_id] = (m[t.category_id] ?? 0) + 1;
  return m;
}
export function myOverdueCount(ctx: Ctx, memberId: string) {
  return ctx.views.filter((t) => t.assigned_to_id === memberId && t.flag === "Overdue").length;
}

/* My Tasks ----------------------------------------------------------- */
export const MY_GROUPS = [
  { key: "overdue", label: "Overdue" },
  { key: "today", label: "Today" },
  { key: "progress", label: "In Progress" },
  { key: "waiting", label: "Waiting / Pending" },
  { key: "upcoming", label: "Upcoming" },
  { key: "completed", label: "Completed" },
] as const;
export type MyGroupKey = (typeof MY_GROUPS)[number]["key"];
export function myTasks(ctx: Ctx, memberId: string, extra: TaskFilters = {}) {
  const { today } = ctx;
  const out: Record<MyGroupKey, TaskView[]> = {
    overdue: [],
    today: [],
    progress: [],
    waiting: [],
    upcoming: [],
    completed: [],
  };
  const rows = ctx.views.filter(
    (t) =>
      t.assigned_to_id === memberId && matchesFilters(t, { ...extra, state: undefined }, today),
  );
  for (const t of rows) {
    if (t.state === "Closed") {
      if (t.closed_on && t.closed_on >= addDays(today, -30)) out.completed.push(t);
      continue;
    }
    if (t.flag === "Overdue") out.overdue.push(t);
    else if (t.due_date === today) out.today.push(t);
    else if (t.status_key === "in_progress") out.progress.push(t);
    else if (t.status_key === "pending" || t.status_key === "waiting" || t.status_key === "on_hold")
      out.waiting.push(t);
    else out.upcoming.push(t);
  }
  for (const k of Object.keys(out) as MyGroupKey[]) out[k] = sortViews(out[k]);
  return out;
}

/* Calendar ------------------------------------------------------------ */
export interface CalFilters {
  /** only this person's work: tasks assigned to them, and tasks on which they have a subtask */
  mine?: { memberId: string; taskIds: string[] };
  assigneeId?: string;
  categoryId?: string;
  showClosed?: boolean;
}
export function calendarTasks(ctx: Ctx, from: string, to: string, f: CalFilters) {
  const { today } = ctx;
  const base = ctx.views.filter(
    (t) =>
      matchesFilters(t, { assigneeId: f.assigneeId, categoryId: f.categoryId }, today) &&
      (!f.mine || t.assigned_to_id === f.mine.memberId || f.mine.taskIds.includes(t.id)),
  );
  const byDay: Record<string, TaskView[]> = {};
  for (const t of base) {
    const day = t.state === "Closed" ? t.closed_on : t.due_date;
    if (!day || day < from || day > to) continue;
    if (t.state === "Closed" && !f.showClosed) continue;
    (byDay[day] ??= []).push(t);
  }
  for (const k of Object.keys(byDay)) byDay[k] = sortViews(byDay[k]);
  const overdue = sortViews(base.filter((t) => t.flag === "Overdue"));
  return { byDay, overdue, today };
}

/* Reports -------------------------------------------------------------- */
export interface ReportFilters {
  dateField?: "raised" | "due" | "closed";
  from?: string;
  to?: string;
  categoryId?: string;
  companyId?: string;
  assigneeId?: string;
}
export function reportData(ctx: Ctx, f: ReportFilters) {
  const { d, today } = ctx;
  const tf = dashToTaskFilters({ ...f, statusIds: undefined, priorityId: undefined });
  const rows = ctx.views.filter((t) => matchesFilters(t, tf, today));
  const open = rows.filter((t) => t.state === "Open");
  const closed = rows.filter((t) => t.state === "Closed");

  const byCategory = d.categories
    .map((c) => ({
      name: c.name,
      open: open.filter((t) => t.category_id === c.id).length,
      closed: closed.filter((t) => t.category_id === c.id).length,
    }))
    .filter((r) => r.open + r.closed > 0);
  const byCompany = d.companies
    .map((c) => ({
      name: c.name,
      open: open.filter((t) => t.company_id === c.id).length,
      closed: closed.filter((t) => t.company_id === c.id).length,
    }))
    .filter((r) => r.open + r.closed > 0);
  const inPeriod = (t: TaskView) =>
    (!f.from && !f.to) ||
    (!!t.closed_on && (!f.from || t.closed_on >= f.from) && (!f.to || t.closed_on <= f.to));
  const byAssignee = d.members
    .map((m) => {
      const mine = rows.filter((t) => t.assigned_to_id === m.id);
      return {
        name: m.full_name,
        open: mine.filter((t) => t.state === "Open").length,
        overdue: mine.filter((t) => t.flag === "Overdue").length,
        closedInPeriod: mine.filter((t) => t.state === "Closed" && inPeriod(t)).length,
      };
    })
    .filter((r) => r.open + r.overdue + r.closedInPeriod > 0);
  const byPriority = d.priorities
    .sort((a, b) => a.rank - b.rank)
    .map((p) => ({
      name: p.name,
      color: p.color,
      value: rows.filter((t) => t.priority_id === p.id).length,
    }))
    .filter((r) => r.value > 0);
  const overdue = sortViews(
    open.filter((t) => t.flag === "Overdue"),
    "due",
    "asc",
  );
  const ageing = ageingRows(d.members, open);
  const ageingDetail = [...open].sort((a, b) => b.days_open - a.days_open);

  const months: { key: string; label: string; raised: number; closed: number }[] = [];
  const startM = startOfMonth(addMonths(today, -11));
  const noDate = ctx.views.filter((t) =>
    matchesFilters(
      t,
      { categoryId: f.categoryId, companyId: f.companyId, assigneeId: f.assigneeId },
      today,
    ),
  );
  for (let i = 0; i < 12; i++) {
    const ms = addMonths(startM, i);
    const me = endOfMonth(ms);
    months.push({
      key: ms.slice(0, 7),
      label: monthLabel(ms),
      raised: noDate.filter((t) => t.raised_date >= ms && t.raised_date <= me).length,
      closed: noDate.filter((t) => t.closed_on && t.closed_on >= ms && t.closed_on <= me).length,
    });
  }
  return {
    total: rows.length,
    open: open.length,
    closed: closed.length,
    byCategory,
    byCompany,
    byAssignee,
    byPriority,
    overdue,
    ageing,
    ageingDetail,
    months,
  };
}
