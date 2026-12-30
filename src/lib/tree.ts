import type { Lookups } from "./queries";
import type { TaskView } from "./types";

/** The Company > Project > Task structure behind the Work Tree page and the Companies page. Plain data, no screen code. */
export interface TreeFilters {
  companyId?: string;
  projectId?: string;
  personId?: string;
  q?: string;
  state?: "all" | "open" | "closed";
  /** also list companies and projects that have no matching task */
  empty?: boolean;
}
export interface TreeCounts {
  total: number;
  open: number;
  inProgress: number;
  closed: number;
  overdue: number;
  /** share of tasks closed, 0-100 */
  pct: number;
}
export interface ProjectNode extends TreeCounts {
  /** null = tasks of the company that belong to no project */
  id: string | null;
  key: string;
  name: string;
  code?: string;
  color: string;
  status?: string;
  leadId?: string | null;
  tasks: TaskView[];
}
export interface CompanyNode extends TreeCounts {
  id: string;
  key: string;
  name: string;
  code?: string;
  color: string;
  active: boolean;
  projects: ProjectNode[];
}

export function countTasks(rows: TaskView[]): TreeCounts {
  const n = (keep: (t: TaskView) => boolean) => rows.filter(keep).length;
  const closed = n((t) => t.state === "Closed");
  return {
    total: rows.length,
    closed,
    inProgress: n((t) => t.state === "Open" && t.status_key === "in_progress"),
    open: n((t) => t.state === "Open" && t.status_key !== "in_progress"),
    overdue: n((t) => t.flag === "Overdue"),
    pct: rows.length ? Math.round((closed / rows.length) * 100) : 0,
  };
}

/** The four steps a task moves through. The exact status still shows on the task. */
export const STAGES = [
  { key: "todo", label: "Not started" },
  { key: "doing", label: "In progress" },
  { key: "waiting", label: "Waiting / on hold" },
  { key: "done", label: "Closed" },
] as const;
export type Stage = (typeof STAGES)[number]["key"];
export function stageOf(t: Pick<TaskView, "state" | "status_key">): Stage {
  if (t.state === "Closed") return "done";
  if (t.status_key === "in_progress") return "doing";
  return t.status_key === "not_started" ? "todo" : "waiting";
}

const byOrder = (a: TaskView, b: TaskView) =>
  a.sort_rank - b.sort_rank ||
  (a.due_date ?? "9999").localeCompare(b.due_date ?? "9999") ||
  a.priority_rank - b.priority_rank ||
  a.task_code.localeCompare(b.task_code, undefined, { numeric: true });

export function buildTree(
  views: TaskView[],
  d: Pick<Lookups, "companies" | "projects">,
  f: TreeFilters = {},
): CompanyNode[] {
  const q = f.q?.trim().toLowerCase();
  const rows = views.filter(
    (t) =>
      (!f.companyId || t.company_id === f.companyId) &&
      (!f.projectId || t.project_id === f.projectId) &&
      (!f.personId || t.assigned_to_id === f.personId) &&
      (!f.state || f.state === "all" || t.state === (f.state === "open" ? "Open" : "Closed")) &&
      (!q ||
        `${t.task_code} ${t.title} ${t.project_name ?? ""} ${t.company_name}`
          .toLowerCase()
          .includes(q)),
  );
  // with a person or a search chosen, an empty branch is never what was asked for
  const empty = !!f.empty && !f.personId && !q;
  type Extra = { color?: string; code?: string; status?: string };
  const companies = [...d.companies]
    .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name))
    .map((c) => ({
      id: c.id,
      name: c.name,
      code: c.short_code,
      active: c.is_active,
      color: (c as Extra).color ?? "#344b68",
    }));
  // a task always keeps its place, even if its company is missing from the list
  for (const t of rows)
    if (!companies.some((c) => c.id === t.company_id))
      companies.push({
        id: t.company_id,
        name: t.company_name,
        code: "",
        active: true,
        color: "#344b68",
      });

  return companies
    .filter((c) => !f.companyId || c.id === f.companyId)
    .map((c) => {
      const mine = rows.filter((t) => t.company_id === c.id);
      const node = (
        id: string | null,
        name: string,
        color: string,
        x: Extra & { leadId?: string | null } = {},
      ): ProjectNode => {
        const tasks = mine.filter((t) => (t.project_id ?? null) === id).sort(byOrder);
        return {
          id,
          key: id ? `p:${id}` : `n:${c.id}`,
          name,
          color,
          code: x.code,
          status: x.status,
          leadId: x.leadId,
          tasks,
          ...countTasks(tasks),
        };
      };
      const known = [...(d.projects ?? [])]
        .filter((p) => p.company_id === c.id)
        .sort((a, b) => a.sort_order - b.sort_order || a.name.localeCompare(b.name));
      const projects = known.map((p) =>
        node(p.id, p.name, (p as Extra).color ?? "#4388d6", {
          code: (p as Extra).code,
          status: (p as Extra).status,
          leadId: p.assigned_to_id,
        }),
      );
      for (const t of mine)
        if (t.project_id && !projects.some((p) => p.id === t.project_id))
          projects.push(node(t.project_id, t.project_name ?? "Project", "#8792a2"));
      const kept = projects.filter(
        (p) => (p.total > 0 || empty) && (!f.projectId || p.id === f.projectId),
      );
      const loose = node(null, "No project", "#8792a2");
      if (loose.total) kept.push(loose);
      return { ...c, key: `c:${c.id}`, projects: kept, ...countTasks(mine) };
    })
    .filter((c) => c.projects.length > 0 || (empty && (c.active || !!f.companyId) && !f.projectId));
}

/** Every node that opens and closes, for "Expand all" and "Collapse". */
export const treeKeys = (tree: CompanyNode[], level: "companies" | "projects") =>
  level === "companies"
    ? tree.map((c) => c.key)
    : tree.flatMap((c) => c.projects.map((p) => p.key));

const DAY = 86400000;
const day = (s: string) => Date.parse(s.slice(0, 10) + "T00:00:00Z") / DAY;
/** First and last day the timeline shows, and where each task's bar sits (percent). A task runs from raised to closed, or to its due date. */
export function timeline(tasks: TaskView[], today: string) {
  const end = (t: TaskView) =>
    Math.max(day(t.raised_date), day(t.closed_on ?? t.due_date ?? today));
  const now = day(today);
  const from = Math.min(now, ...tasks.map((t) => day(t.raised_date))) - 1;
  const to = Math.max(now, ...tasks.map(end)) + 2;
  const at = (n: number) => ((n - from) / (to - from)) * 100;
  const iso = (n: number) => new Date(n * DAY).toISOString().slice(0, 10);
  const step = Math.max(1, Math.ceil((to - from) / 6));
  const ticks: { date: string; left: number }[] = [];
  for (let n = from + 1; n < to; n += step) ticks.push({ date: iso(n), left: at(n) });
  return {
    today: at(now + 0.5),
    ticks,
    bar: (t: TaskView) => ({
      left: at(day(t.raised_date)),
      width: at(end(t) + 1) - at(day(t.raised_date)),
    }),
  };
}
