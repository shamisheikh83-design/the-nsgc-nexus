import { auditRange } from "./audit";
import { PICTURE_ERROR, pictureOk, withoutPicture } from "./picture";
import type { PostgrestError, SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import type { Backend, BulkResult, LookupTable, Lookups } from "./backend";
import { checkMemberChange } from "./access";
import { addDays, todayPK } from "./dates";
import {
  groupCount,
  type AttentionGroup,
  type DashboardData,
  type DashFilters,
  type GroupCount,
} from "./queries";
import { BANDS, defaultCompanyId, type Member, type Subtask } from "./types";
import { buildSummary, type ImportPlan } from "./importer";
import { RuleError, type DB, type FeedItem } from "./store";
import type {
  AuditEntry,
  EventType,
  SortKey,
  Source,
  SystemKey,
  Task,
  TaskFilters,
  TaskView,
} from "./types";

// The generated types file has no tables until the schema is applied, so use an untyped client.
export const sb = supabase as unknown as SupabaseClient;

const TABLE: Record<LookupTable, string> = {
  categories: "categories",
  companies: "companies",
  projects: "projects",
  priorities: "priorities",
  statuses: "statuses",
  members: "team_members",
};

/** Turn a Postgres/PostgREST error into a message that is safe to show. */
export function friendly(e: PostgrestError | { message: string; code?: string }): string {
  const m = e.message ?? "Something went wrong.";
  if (e.code === "42501" || /row-level security/i.test(m))
    return "You don't have permission to do that.";
  if (e.code === "23505")
    return /task_code/.test(m) ? "That Task ID already exists." : "That already exists.";
  if (e.code === "23503") {
    if (/projects_company_id/.test(m))
      return "This company still has projects. Delete them, or move them to another company, first.";
    if (/tasks_company_id/.test(m))
      return "This company still has tasks. Delete them, or move them to another company, first.";
    if (/tasks_project_id/.test(m))
      return "This project still has tasks. Delete them, or move them to another project, first.";
    if (/task_series_(company|project)_id/.test(m))
      return "A repeating task still uses this. Change or delete the repeating task first.";
    return "That is still in use by other records.";
  }
  if (e.code === "PGRST205" || e.code === "42P01")
    return "The database isn't set up yet. Ask Lovable to apply docs/database/schema.sql.";
  return m;
}
function ok<T>(r: { data: T | null; error: PostgrestError | null }): T {
  if (r.error) throw new RuleError(friendly(r.error));
  return r.data as T;
}
const nz = (v: unknown) => {
  const s = typeof v === "string" ? v.trim() : v;
  return s === "" || s === undefined ? null : s;
};

/* ---- Lookups --------------------------------------------------------------- */
async function lookups(): Promise<Lookups> {
  const [co, pj, cat, pri, st, mem, set] = await Promise.all([
    sb.from("companies").select("*").order("sort_order"),
    sb.from("projects").select("*").order("sort_order"),
    sb.from("categories").select("*").order("sort_order"),
    sb.from("priorities").select("*").order("rank"),
    sb.from("statuses").select("*").order("sort_order"),
    sb.from("team_members").select("*").order("full_name"),
    sb.from("app_settings").select("*").limit(1).maybeSingle(),
  ]);
  const settings = ok(set) as Record<string, unknown> | null;
  if (!settings)
    throw new RuleError(
      "App settings are missing. Re-run the seed section of docs/database/schema.sql.",
    );
  return {
    companies: ok(co),
    projects: ok(pj),
    categories: ok(cat),
    priorities: ok(pri),
    statuses: ok(st),
    members: ok(mem),
    settings: settings as unknown as Lookups["settings"],
  };
}
let lkCache: { at: number; v: Promise<Lookups> } | null = null;
const cachedLookups = () => {
  if (!lkCache || Date.now() - lkCache.at > 3000) lkCache = { at: Date.now(), v: lookups() };
  return lkCache.v;
};
/** Forget the companies, projects and people read a moment ago: call after changing any of them. */
export const dropLookupCache = () => {
  lkCache = null;
};

/* ---- Row → TaskView ---------------------------------------------------------- */
// tasks_v already carries the server-calculated state, flag, ageing band, days open, staleness and sort rank.
function toView(r: Record<string, unknown>, lk: Lookups): TaskView {
  const cat = lk.categories.find((c) => c.id === r.category_id);
  const pri = lk.priorities.find((p) => p.id === r.priority_id);
  const st = lk.statuses.find((s) => s.id === r.status_id);
  const by = lk.members.find((m) => m.id === r.latest_update_by);
  return {
    ...(r as unknown as Task),
    state: r.state as TaskView["state"],
    days_open: Number(r.days_open),
    flag: r.flag as TaskView["flag"],
    ageing_band: (r.ageing_band as TaskView["ageing_band"]) ?? null,
    responsible_to_id: (r.responsible_to_id as string | null) ?? null,
    responsible_to_name: (r.responsible_to_name as string | null) ?? null,
    is_stale: !!r.is_stale,
    is_long_pending: !!r.is_long_pending,
    sort_rank: Number(r.sort_rank) as TaskView["sort_rank"],
    category_name: String(r.category_name),
    category_icon: cat?.icon ?? "Briefcase",
    category_color: cat?.color ?? "#8792a2",
    company_name: String(r.company_name),
    project_name: (r.project_name as string | null) ?? null,
    subtask_total: Number(r.subtask_total ?? 0),
    subtask_done: Number(r.subtask_done ?? 0),
    assignee_name: String(r.assignee_name),
    assignee_code: String(r.assignee_code),
    priority_name: String(r.priority_name),
    priority_rank: Number(r.priority_rank),
    priority_color: pri?.color ?? "#8792a2",
    status_name: String(r.status_name),
    status_color: st?.color ?? "#8792a2",
    status_key: (r.status_key as SystemKey | null) ?? null,
    status_closed: !!r.status_closed,
    latest_update_author: by?.full_name ?? null,
  };
}

/* ---- Filters / sorting (server-side) -------------------------------------------- */
type Q = ReturnType<ReturnType<SupabaseClient["from"]>["select"]>;
export function applyFilters(q: Q, f: TaskFilters, today: string): Q {
  let x = q;
  if (f.state === "open") x = x.eq("status_closed", false);
  if (f.state === "closed") x = x.eq("status_closed", true);
  if (f.statusIds?.length) x = x.in("status_id", f.statusIds);
  if (f.categoryId) x = x.eq("category_id", f.categoryId);
  if (f.companyId) x = x.eq("company_id", f.companyId);
  if (f.projectId) x = x.eq("project_id", f.projectId);
  if (f.assigneeId) x = x.eq("assigned_to_id", f.assigneeId);
  if (f.priorityId) x = x.eq("priority_id", f.priorityId);
  if (f.flag) x = x.eq("flag", f.flag);
  if (f.responsibleToId === "none") x = x.is("responsible_to_id", null);
  else if (f.responsibleToId) x = x.eq("responsible_to_id", f.responsibleToId);
  if (f.band) x = x.eq("ageing_band", f.band);
  if (f.stale) x = x.eq("is_stale", true);
  if (f.longPending) x = x.eq("is_long_pending", true);
  if (f.dueFrom) x = x.gte("due_date", f.dueFrom);
  if (f.dueTo) x = x.lte("due_date", f.dueTo);
  if (f.raisedFrom) x = x.gte("raised_date", f.raisedFrom);
  if (f.raisedTo) x = x.lte("raised_date", f.raisedTo);
  if (f.closedFrom) x = x.gte("closed_on", f.closedFrom);
  if (f.closedTo) x = x.lte("closed_on", f.closedTo);
  if (f.closedWithinDays !== undefined) x = x.gte("closed_on", addDays(today, -f.closedWithinDays));
  for (const raw of (f.q ?? "").split(/\s+/)) {
    const t = raw.replace(/[,()"\\%*_]/g, "");
    if (!t) continue;
    x = x.or(
      ["task_code", "title", "details", "latest_update", "mjt_job_id", "legacy_s_no"]
        .map((c) => `${c}.ilike.*${t}*`)
        .join(","),
    );
  }
  return x;
}
const SORT_COL: Record<SortKey, string> = {
  default: "sort_rank",
  code: "task_no",
  title: "title",
  category: "category_name",
  company: "company_name",
  assignee: "assignee_name",
  priority: "priority_rank",
  status: "status_name",
  due: "due_date",
  days: "days_open",
  latest: "latest_update_at",
  raised: "raised_date",
};
export function applyOrder(q: Q, sort: SortKey, dir: "asc" | "desc"): Q {
  let x = q;
  if (sort !== "default")
    x = x.order(SORT_COL[sort], { ascending: dir === "asc", nullsFirst: false });
  // default order: sort_rank, due date (nulls last), priority, task number
  for (const [c, asc] of [
    ["sort_rank", true],
    ["due_date", true],
    ["priority_rank", true],
    ["task_no", true],
  ] as const)
    if (SORT_COL[sort] !== c) x = x.order(c, { ascending: asc, nullsFirst: false });
  return x;
}

async function viewById(id: string, lk: Lookups): Promise<TaskView> {
  const r = ok(await sb.from("tasks_v").select("*").eq("id", id).maybeSingle());
  if (!r) throw new RuleError("Task not found, or you don't have access to it.");
  return toView(r as Record<string, unknown>, lk);
}

/* ---- Audit ------------------------------------------------------------------------ */
async function audit(
  scope: { memberId: string },
  entity: string,
  entityId: string | null,
  action: string,
  o: unknown,
  n: unknown,
) {
  const r = await sb.from("audit_log").insert({
    entity,
    entity_id: entityId,
    action,
    old_value: withoutPicture(o) ?? null,
    new_value: withoutPicture(n) ?? null,
    actor_id: scope.memberId,
  });
  if (r.error) console.warn("audit_log write failed", r.error.message);
}

/** Update many tasks in batches. Rows the database leaves untouched (not allowed or not visible) are reported. */
async function bulkUpdate(
  ids: string[],
  patch: Record<string, unknown>,
  denied: string,
): Promise<BulkResult> {
  const out: BulkResult = { done: 0, failed: [] };
  for (let i = 0; i < ids.length; i += 100) {
    const part = ids.slice(i, i + 100);
    const r = await sb.from("tasks").update(patch).in("id", part).select("id");
    if (r.error) {
      for (const id of part) out.failed.push({ id, reason: friendly(r.error) });
      continue;
    }
    const got = new Set((r.data ?? []).map((x: { id: string }) => x.id));
    out.done += got.size;
    for (const id of part) if (!got.has(id)) out.failed.push({ id, reason: denied });
  }
  return out;
}

export const supabaseBackend: Backend = {
  mode: "supabase",
  lookups: cachedLookups,

  /** Dashboard: ONE database call (`dashboard_data`), mapped to the same shape the screen already uses. */
  async dashboard(_scope, f: DashFilters): Promise<DashboardData> {
    const lk = await cachedLookups();
    const r = await sb.rpc("dashboard_data", {
      p: {
        company: f.companyId ?? null,
        assignee: f.assigneeId ?? null,
        category: f.categoryId ?? null,
        priority: f.priorityId ?? null,
        statuses: f.statusIds ?? [],
        date_field: f.dateField ?? "raised",
        from: f.from ?? null,
        to: f.to ?? null,
      },
    });
    if (r.error) throw new RuleError(friendly(r.error));
    const d = r.data as {
      kpis: DashboardData["kpis"];
      members?: {
        id: string;
        open: number;
        inProgress: number;
        closed: number;
        projects?: number;
        subtasks?: number;
      }[];
      companies?: GroupCount[];
      projects?: GroupCount[];
      categories: { id: string; open: number; closed: number }[];
      ageing: Record<string, number | string>[];
      attention: Record<
        string,
        {
          count: number;
          items: { id: string; code: string; title: string; assignee: string; figure: string }[];
        }
      >;
    };
    const categories = lk.categories
      .filter((c) => c.is_active)
      .sort((a, b) => a.sort_order - b.sort_order)
      .map((c) => {
        const x = d.categories.find((y) => y.id === c.id);
        const open = Number(x?.open ?? 0),
          closed = Number(x?.closed ?? 0);
        return { category: c, open, closed, total: open + closed };
      });
    const rows = d.ageing.map((x) => {
      const bands = Object.fromEntries(BANDS.map((b) => [b.key, Number(x[b.key] ?? 0)])) as Record<
        (typeof BANDS)[number]["key"],
        number
      >;
      return {
        group: String(x.group),
        groupId: (x.id as string | null) ?? null,
        bands,
        total: Number(x.total ?? 0),
      };
    });
    const total = {
      group: "Total",
      groupId: null as string | null,
      bands: Object.fromEntries(
        BANDS.map((b) => [b.key, rows.reduce((a, r2) => a + r2.bands[b.key], 0)]),
      ) as (typeof rows)[number]["bands"],
      total: rows.reduce((a, r2) => a + r2.total, 0),
    };
    const s = lk.settings;
    const att = (key: string, rpcKey: string, label: string): AttentionGroup => {
      const g = d.attention?.[rpcKey] ?? { count: 0, items: [] };
      const figures = new Map(g.items.map((i) => [i.code, i.figure]));
      return {
        key,
        label,
        count: Number(g.count),
        items: g.items.map((i) => ({
          id: i.id,
          task_code: i.code,
          title: i.title,
          assignee_code: i.assignee,
          assignee_name:
            lk.members.find((m) => m.short_code === i.assignee)?.full_name ?? i.assignee,
        })) as unknown as TaskView[],
        figure: (t) => figures.get(t.task_code) ?? "",
      };
    };
    return {
      kpis: Object.fromEntries(
        Object.entries(d.kpis).map(([k, v]) => [k, Number(v)]),
      ) as DashboardData["kpis"],
      members: lk.members
        .filter((m) => m.is_active)
        .sort((a, b) => a.full_name.localeCompare(b.full_name))
        .map((m) => {
          const x = d.members?.find((y) => y.id === m.id);
          const open = Number(x?.open ?? 0),
            inProgress = Number(x?.inProgress ?? 0),
            closed = Number(x?.closed ?? 0);
          return {
            id: m.id,
            open,
            inProgress,
            closed,
            total: open + inProgress + closed,
            projects: Number(x?.projects ?? 0),
            subtasks: Number(x?.subtasks ?? 0),
          };
        }),
      companies: lk.companies
        .filter((c) => c.is_active)
        .map((c) =>
          groupCount(
            c.id,
            d.companies?.find((x) => x.id === c.id),
          ),
        ),
      projects: lk.projects
        .filter((p) => p.is_active)
        .map((p) =>
          groupCount(
            p.id,
            d.projects?.find((x) => x.id === p.id),
          ),
        ),
      categories,
      ageing: [...rows, total] as DashboardData["ageing"],
      attention: [
        att("overdue", "overdue", "Overdue"),
        att("soon", "dueSoon", `Due within ${s.due_soon_days} days`),
        att("high", "highOpen", "High-priority open"),
        att("nodue", "noDue", "No due date"),
        att("stale", "stale", `No update in ${s.stale_update_days}+ days`),
        att("long", "longPending", `Open longer than ${s.long_pending_days} days`),
      ],
      today: todayPK(),
    };
  },

  async listTasks(_scope, f, o) {
    const lk = await cachedLookups();
    const from = (o.page - 1) * o.pageSize;
    let q = sb.from("tasks_v").select("*", { count: "exact" }) as unknown as Q;
    q = applyOrder(applyFilters(q, f, todayPK()), o.sort, o.dir);
    const r = await (
      q as unknown as {
        range: (
          a: number,
          b: number,
        ) => Promise<{
          data: unknown[] | null;
          error: PostgrestError | null;
          count: number | null;
        }>;
      }
    ).range(from, from + o.pageSize - 1);
    if (r.error) throw new RuleError(friendly(r.error));
    return {
      rows: (r.data ?? []).map((x) => toView(x as Record<string, unknown>, lk)),
      total: r.count ?? 0,
      page: o.page,
      pageSize: o.pageSize,
    };
  },

  async getTask(_scope, code) {
    const lk = await cachedLookups();
    const r = ok(await sb.from("tasks_v").select("*").eq("task_code", code).maybeSingle());
    return r ? toView(r as Record<string, unknown>, lk) : null;
  },

  async allViews() {
    const lk = await cachedLookups();
    const out: TaskView[] = [];
    for (let from = 0; ; from += 1000) {
      const r = ok(
        await sb
          .from("tasks_v")
          .select("*")
          .order("task_no")
          .range(from, from + 999),
      ) as unknown[];
      out.push(...r.map((x) => toView(x as Record<string, unknown>, lk)));
      if (r.length < 1000) break;
    }
    return out;
  },

  async feed(_scope, taskId) {
    const lk = await cachedLookups();
    const name = (id?: string | null) => lk.members.find((m) => m.id === id)?.full_name ?? "—";
    let a = sb
      .from("activity_log")
      .select("*")
      .neq("event_type", "progress_added")
      .order("occurred_at", { ascending: false })
      .limit(1500);
    let u = sb
      .from("task_updates")
      .select("*, tasks(task_code, title)")
      .order("update_date", { ascending: false })
      .limit(1500);
    if (taskId) {
      a = a.eq("task_id", taskId);
      u = u.eq("task_id", taskId);
    }
    const [ar, ur] = await Promise.all([a, u]);
    const items: FeedItem[] = [];
    for (const e of (ok(ar) ?? []) as Record<string, unknown>[])
      items.push({
        id: String(e.id),
        kind: "event",
        task_id: String(e.task_id),
        task_code: String(e.task_code),
        task_title: String(e.task_title),
        event_type: e.event_type as EventType,
        description: String(e.description),
        field_name: (e.field_name as string) ?? null,
        old_value: (e.old_value as string) ?? null,
        new_value: (e.new_value as string) ?? null,
        at: String(e.occurred_at),
        actor_id: (e.actor_id as string) ?? null,
        actor_name: name(e.actor_id as string),
        source: e.source as Source,
      });
    for (const e of (ok(ur) ?? []) as (Record<string, unknown> & {
      tasks: { task_code: string; title: string } | null;
    })[])
      items.push({
        id: String(e.id),
        kind: "update",
        task_id: String(e.task_id),
        task_code: e.tasks?.task_code ?? "",
        task_title: e.tasks?.title ?? "",
        event_type: "progress_added",
        description: "Progress update",
        note: String(e.note),
        field_name: null,
        old_value: null,
        new_value: null,
        at: String(e.update_date),
        actor_id: (e.created_by as string) ?? null,
        actor_name: name(e.created_by as string),
        source: e.source as Source,
      });
    return items.sort((x, y) => (x.at < y.at ? 1 : x.at > y.at ? -1 : 0));
  },

  async createTask(scope, input, opts) {
    const lk = await cachedLookups();
    if (!input.title?.trim()) throw new RuleError("Task title is required.");
    if (!input.details?.trim()) throw new RuleError("Details / action is required.");
    const status = lk.statuses.find((s) => s.id === input.status_id);
    if (!status) throw new RuleError("Choose a status.");
    if (status.is_closed) throw new RuleError("A new task can't start in a closed status.");
    const raised = input.raised_date ?? todayPK();
    if (input.due_date && input.due_date < raised && !opts.allowDueBeforeRaised)
      throw new RuleError("Due date can't be before the raised date.");
    // a task in a project always carries the project's company
    const project = input.project_id
      ? lk.projects.find((p) => p.id === input.project_id)
      : undefined;
    if (input.project_id && !project) throw new RuleError("Choose a project.");
    for (const st of input.subtasks ?? []) {
      if (!st.title.trim()) throw new RuleError("Give every subtask an activity.");
      if (!st.assigned_to_id) throw new RuleError("Choose who each subtask is assigned to.");
    }
    // The client-chosen id doubles as the idempotency key: a double-click inserts the same primary key twice.
    const id = opts.idempotencyKey ?? crypto.randomUUID();
    const ins = await sb.from("tasks").insert({
      id,
      title: input.title.trim(),
      details: input.details.trim(),
      category_id: input.category_id,
      company_id: project?.company_id ?? input.company_id,
      project_id: project?.id ?? null,
      assigned_to_id: input.assigned_to_id,
      priority_id: input.priority_id,
      status_id: input.status_id,
      raised_date: raised,
      due_date: nz(input.due_date),
      next_step: nz(input.next_step),
      mjt_job_id: nz(input.mjt_job_id),
      legacy_s_no: nz(input.legacy_s_no),
      ...(input.source ? { source: input.source } : {}),
    });
    if (ins.error && !(ins.error.code === "23505" && /tasks_pkey/.test(ins.error.message)))
      throw new RuleError(friendly(ins.error));
    if (!ins.error && nz(input.latest_update)) {
      const up = await sb
        .from("task_updates")
        .insert({ task_id: id, note: String(nz(input.latest_update)), created_by: scope.memberId });
      if (up.error) throw new RuleError(friendly(up.error));
    }
    if (!ins.error && input.subtasks?.length) {
      const sr = await sb.from("subtasks").insert(
        input.subtasks.map((st, i) => ({
          task_id: id,
          title: st.title.trim(),
          assigned_to_id: st.assigned_to_id,
          created_by: scope.memberId,
          sort_order: i + 1,
        })),
      );
      if (sr.error)
        throw new RuleError(
          `The task was created, but its subtasks were not: ${friendly(sr.error)}`,
        );
    }
    return viewById(id, lk);
  },

  async updateTask(scope, id, patch, opts = {}) {
    const lk = await cachedLookups();
    const cur = ok(await sb.from("tasks").select("*").eq("id", id).maybeSingle()) as Task | null;
    if (!cur) throw new RuleError("Task not found.");
    const row: Record<string, unknown> = {};
    if (patch.project_id && patch.project_id !== cur.project_id && patch.company_id === undefined) {
      const pj = lk.projects.find((p) => p.id === patch.project_id);
      if (pj) row.company_id = pj.company_id;
    }
    for (const [k, v] of Object.entries(patch)) {
      if (v === undefined) continue;
      row[k] =
        k === "next_step" || k === "mjt_job_id" || k === "due_date"
          ? nz(v)
          : typeof v === "string"
            ? v.trim()
            : v;
    }
    if ("title" in row && !row.title) throw new RuleError("Task title is required.");
    if ("details" in row && !row.details) throw new RuleError("Details / action is required.");
    const newStatus = patch.status_id
      ? lk.statuses.find((s) => s.id === patch.status_id)
      : undefined;
    const changingStatus = !!newStatus && patch.status_id !== cur.status_id;
    if (changingStatus && newStatus!.system_key === "cancelled" && !opts.reason?.trim())
      throw new RuleError("Add a short reason to cancel this task.");
    if (
      changingStatus &&
      newStatus!.system_key === "shifted_mjt" &&
      !(nz(row.mjt_job_id) ?? cur.mjt_job_id)
    )
      throw new RuleError("MJT Job ID is required to shift a task to MJT.");
    if (changingStatus && opts.closedOn) row.closed_on = opts.closedOn;
    if (Object.keys(row).length) {
      // One UPDATE: the triggers apply closed_on, ageing and the activity log atomically.
      const r = await sb.from("tasks").update(row).eq("id", id).select("id");
      if (r.error) throw new RuleError(friendly(r.error));
      if (!r.data?.length)
        throw new RuleError("Task not found, or you don't have permission to change it.");
    }
    if (changingStatus && newStatus!.system_key === "cancelled") {
      const u = await sb.from("task_updates").insert({
        task_id: id,
        note: `Cancelled: ${opts.reason!.trim()}`,
        created_by: scope.memberId,
      });
      if (u.error) throw new RuleError(friendly(u.error));
    }
    return viewById(id, lk);
  },

  async addProgress(scope, id, note) {
    const text = note.trim();
    if (!text) throw new RuleError("Write the update first.");
    const r = await sb
      .from("task_updates")
      .insert({ task_id: id, note: text, created_by: scope.memberId });
    if (r.error) throw new RuleError(friendly(r.error));
  },

  async reopenTask(scope, id) {
    const lk = await cachedLookups();
    const target = lk.statuses.find((s) => s.system_key === "in_progress")!;
    return supabaseBackend.updateTask(scope, id, { status_id: target.id });
  },

  async softDeleteTask(_scope, id) {
    const r = await sb.from("tasks").update({ is_deleted: true }).eq("id", id).select("id");
    if (r.error) throw new RuleError(friendly(r.error));
    if (!r.data?.length) throw new RuleError("Only an admin can delete tasks.");
  },

  async listSubtasks(_scope, taskId) {
    const r = ok(
      await sb
        .from("subtasks")
        .select("*")
        .eq("task_id", taskId)
        .order("sort_order")
        .order("created_at"),
    );
    return r as unknown as Subtask[];
  },

  async mySubtasks(scope) {
    const subs = ok(
      await sb
        .from("subtasks")
        .select("*")
        .eq("assigned_to_id", scope.memberId)
        .order("created_at"),
    ) as unknown as Subtask[];
    if (!subs.length) return [];
    const ids = [...new Set(subs.map((x) => x.task_id))];
    const tasks = ok(
      await sb.from("tasks_v").select("id,task_code,title,status_closed").in("id", ids),
    ) as { id: string; task_code: string; title: string; status_closed: boolean }[];
    const byTask = new Map(tasks.map((t) => [t.id, t]));
    return subs
      .filter((x) => byTask.has(x.task_id))
      .map((x) => {
        const t = byTask.get(x.task_id)!;
        return { ...x, task_code: t.task_code, task_title: t.title, task_closed: t.status_closed };
      })
      .sort((a, b) => Number(a.is_done) - Number(b.is_done));
  },

  async addSubtask(scope, taskId, input) {
    if (!input.title.trim()) throw new RuleError("Give the subtask an activity.");
    if (!input.assigned_to_id) throw new RuleError("Choose who it is assigned to.");
    const count = await sb
      .from("subtasks")
      .select("id", { count: "exact", head: true })
      .eq("task_id", taskId);
    const r = await sb
      .from("subtasks")
      .insert({
        task_id: taskId,
        title: input.title.trim(),
        assigned_to_id: input.assigned_to_id,
        created_by: scope.memberId,
        sort_order: (count.count ?? 0) + 1,
      })
      .select("*")
      .single();
    if (r.error)
      throw new RuleError(
        /row-level security/.test(r.error.message)
          ? "You can't add subtasks to this task."
          : friendly(r.error),
      );
    return r.data as unknown as Subtask;
  },

  async updateSubtask(_scope, id, patch) {
    const row: Record<string, unknown> = {};
    if (patch.title !== undefined) {
      if (!patch.title.trim()) throw new RuleError("Give the subtask an activity.");
      row.title = patch.title.trim();
    }
    if (patch.assigned_to_id !== undefined) row.assigned_to_id = patch.assigned_to_id;
    if (patch.is_done !== undefined) row.is_done = patch.is_done;
    const r = await sb.from("subtasks").update(row).eq("id", id).select("*");
    if (r.error) throw new RuleError(friendly(r.error));
    if (!r.data?.length) throw new RuleError("You can't change this subtask.");
    return r.data[0] as unknown as Subtask;
  },

  async deleteSubtask(_scope, id) {
    const r = await sb.from("subtasks").delete().eq("id", id).select("id");
    if (r.error) throw new RuleError(friendly(r.error));
    if (!r.data?.length)
      throw new RuleError(
        "Only whoever added the subtask, the task owner or an admin can remove it.",
      );
  },

  async bulkMoveCategory(_scope, ids, categoryId) {
    return bulkUpdate(ids, { category_id: categoryId }, "You can't move these tasks.");
  },

  async bulkDelete(_scope, ids) {
    return bulkUpdate(ids, { is_deleted: true }, "Only an admin can delete tasks.");
  },

  async saveLookup(scope, table, row) {
    const lk = await cachedLookups();
    const t = TABLE[table];
    const payload: Record<string, unknown> = { ...row };
    delete payload.login;
    delete payload.system_key;
    if (table === "members") {
      delete payload.user_id;
      if (!payload.email) payload.email = null;
    }
    const label = String(payload.name ?? payload.full_name ?? "").trim();
    if (!label && !row.id) throw new RuleError("A name is required.");
    if (table === "statuses" && row.id) {
      const old = lk.statuses.find((s) => s.id === row.id);
      if (old?.system_key && payload.is_closed !== undefined && payload.is_closed !== old.is_closed)
        throw new RuleError("System statuses can't change between open and closed.");
    }
    if (table === "companies") {
      if (!pictureOk(payload.logo_url)) throw new RuleError(PICTURE_ERROR);
      const before = row.id ? lk.companies.find((c) => c.id === row.id) : undefined;
      const others = lk.companies.filter((c) => c.id !== row.id);
      const next = { ...before, ...(payload as object) } as {
        is_default?: boolean;
        is_active?: boolean;
      };
      if (!others.some((c) => c.is_default && c.is_active) && next.is_active !== false)
        payload.is_default = true;
      else if (before?.is_default && next.is_default === false)
        throw new RuleError("Choose another company as the default instead.");
      if ((payload.is_default ?? before?.is_default) && next.is_active === false)
        throw new RuleError("Make another company the default before deactivating this one.");
    }
    if (table === "members") {
      const before = row.id ? lk.members.find((m) => m.id === row.id) : undefined;
      const why = checkMemberChange(
        scope,
        before,
        { access: "member", ...before, ...(payload as object) } as Member,
        lk.members,
      );
      if (why) throw new RuleError(why);
    }
    if (row.id) {
      const old = ok(
        await sb
          .from(t)
          .select("*")
          .eq("id", row.id as string)
          .maybeSingle(),
      );
      const { id, ...rest } = payload;
      const r = await sb
        .from(t)
        .update(rest)
        .eq("id", id as string)
        .select("*")
        .maybeSingle();
      if (r.error)
        throw new RuleError(
          r.error.code === "23505" ? `"${label}" already exists.` : friendly(r.error),
        );
      await audit(scope, t, String(id), "update", old, r.data);
    } else {
      const { id: _drop, ...rest } = payload;
      void _drop;
      const r = await sb.from(t).insert(rest).select("*").maybeSingle();
      if (r.error)
        throw new RuleError(
          r.error.code === "23505" ? `"${label}" already exists.` : friendly(r.error),
        );
      await audit(scope, t, (r.data as { id: string } | null)?.id ?? null, "create", null, r.data);
    }
    dropLookupCache();
  },

  async deleteLookup(scope, table, id) {
    const t = TABLE[table];
    const col = {
      categories: "category_id",
      companies: "company_id",
      projects: "project_id",
      priorities: "priority_id",
      statuses: "status_id",
    }[table];
    const used = await sb.from("tasks").select("id", { count: "exact", head: true }).eq(col, id);
    if (used.error) throw new RuleError(friendly(used.error));
    const lk = await cachedLookups();
    const row = (lk[table as "companies"] as { id: string; name: string }[]).find(
      (x) => x.id === id,
    );
    if (table === "companies" && (row as unknown as { is_default?: boolean })?.is_default)
      throw new RuleError("Make another company the default before deleting this one.");
    if (used.count)
      throw new RuleError(
        `${used.count} task${used.count === 1 ? " uses" : "s use"} "${row?.name ?? "this item"}". Deactivate it instead.`,
      );
    const r = await sb.from(t).delete().eq("id", id);
    if (r.error) throw new RuleError(friendly(r.error));
    await audit(scope, t, id, "delete", row, null);
    dropLookupCache();
  },

  async reorder(scope, table, ids) {
    const t = TABLE[table];
    const rs = await Promise.all(
      ids.map((id, i) =>
        sb
          .from(t)
          .update({ sort_order: i + 1 })
          .eq("id", id),
      ),
    );
    const bad = rs.find((r) => r.error);
    if (bad?.error) throw new RuleError(friendly(bad.error));
    await audit(scope, t, null, "reorder", null, ids);
    dropLookupCache();
  },

  async saveSettings(scope, patch) {
    const lk = await cachedLookups();
    const next = { ...lk.settings, ...patch } as Lookups["settings"];
    const max = await supabaseBackend.maxTaskNumber();
    if (next.next_task_number < max + 1)
      throw new RuleError(`Next task number can't be lower than ${max + 1}.`);
    if (next.next_task_number < lk.settings.next_task_number)
      throw new RuleError("Next task number can only go up.");
    for (const k of ["due_soon_days", "stale_update_days", "long_pending_days"] as const)
      if (!Number.isInteger(Number(next[k])) || Number(next[k]) < 1)
        throw new RuleError("Day thresholds must be whole numbers of 1 or more.");
    if (!String(next.task_code_prefix).trim()) throw new RuleError("Task ID prefix is required.");
    const r = await sb.from("app_settings").update(patch).eq("id", true).select("*").maybeSingle();
    if (r.error) throw new RuleError(friendly(r.error));
    await audit(scope, "app_settings", null, "update", lk.settings, r.data);
    dropLookupCache();
  },

  async maxTaskNumber() {
    const r = await sb.rpc("max_task_number");
    if (r.error) throw new RuleError(friendly(r.error));
    return Number(r.data ?? 0);
  },

  async audit(_scope, range = {}) {
    const lk = await cachedLookups();
    const { since, before } = auditRange(range);
    let q = sb.from("audit_log").select("*");
    if (since) q = q.gte("occurred_at", since);
    if (before) q = q.lt("occurred_at", before);
    const rows = (ok(await q.order("occurred_at", { ascending: false }).limit(1000)) ??
      []) as AuditEntry[];
    return rows.map((a) => ({
      ...a,
      actor_name: lk.members.find((m) => m.id === a.actor_id)?.full_name ?? "—",
    }));
  },

  async importContext() {
    const lk = await cachedLookups();
    const tasks: Partial<Task>[] = [];
    for (let from = 0; ; from += 1000) {
      const r = ok(
        await sb
          .from("tasks")
          .select("task_code,legacy_s_no,title,raised_date,source")
          .range(from, from + 999),
      ) as Partial<Task>[];
      tasks.push(...r);
      if (r.length < 1000) break;
    }
    return {
      ...lk,
      tasks,
      updates: [],
      activity: [],
      audit: [],
      batches: [],
      version: 1,
    } as unknown as DB;
  },

  async importCommit(scope, plan: ImportPlan, fileName) {
    if (scope.role !== "admin") throw new RuleError("Only an admin can import data.");
    const lk = await cachedLookups();
    // 1. create any new reference values the admin chose to add
    const made = new Map<string, string>();
    const create = async (
      kind: "category" | "company" | "assignee" | "priority" | "status",
      name: string,
    ) => {
      const key = `${kind}:${name}`;
      if (made.has(key)) return made.get(key)!;
      const rows = {
        category: [
          "categories",
          {
            name,
            icon: "Briefcase",
            color: "#8792a2",
            sort_order: lk.categories.length + made.size + 1,
          },
        ],
        company: [
          "companies",
          {
            name,
            short_code: name.slice(0, 3).toUpperCase(),
            sort_order: lk.companies.length + made.size + 1,
          },
        ],
        assignee: [
          "team_members",
          {
            full_name: name,
            short_code:
              name
                .replace(/[^A-Za-z]/g, "")
                .slice(0, 3)
                .toUpperCase() || "NEW",
            role: "user",
            access: "member",
          },
        ],
        priority: ["priorities", { name, rank: lk.priorities.length + made.size + 1 }],
        status: [
          "statuses",
          { name, is_closed: false, sort_order: lk.statuses.length + made.size + 1 },
        ],
      } as const;
      const [t, row] = rows[kind] as unknown as [string, Record<string, unknown>];
      const r = await sb.from(t).insert(row).select("id").single();
      if (r.error) throw new RuleError(friendly(r.error));
      made.set(key, (r.data as { id: string }).id);
      return made.get(key)!;
    };
    const defaults: Record<string, string> = {
      company: defaultCompanyId(lk.companies),
      assignee: scope.memberId,
      category: lk.categories.find((c) => c.is_active)!.id,
      priority: (lk.priorities.find((p) => p.rank === 2) ?? lk.priorities[0]!).id,
      status: lk.statuses.find((s) => s.system_key === "not_started")!.id,
    };
    const resolve = async (ref: string): Promise<string> => {
      if (ref.startsWith("default:")) return defaults[ref.slice(8)]!;
      if (ref.startsWith("new:")) {
        const [, kind, ...rest] = ref.split(":");
        return create(kind as "category", rest.join(":"));
      }
      return ref;
    };
    const all = [...plan.ready, ...plan.attention].sort((a, b) => a.rowNo - b.rowNo);
    const tasks = [];
    for (const p of all)
      tasks.push({
        task_code: p.code || null,
        legacy_s_no: p.task.legacy_s_no,
        title: p.task.title,
        details: p.task.details,
        category_id: await resolve(p.task.category_id),
        company_id: await resolve(p.task.company_id),
        assigned_to_id: await resolve(p.task.assigned_to_id),
        priority_id: await resolve(p.task.priority_id),
        status_id: await resolve(p.task.status_id),
        raised_date: p.task.raised_date,
        due_date: p.task.due_date,
        closed_on: p.task.closed_on,
        next_step: p.task.next_step,
        mjt_job_id: p.task.mjt_job_id,
        updates: p.sheetUpdate ? [p.sheetUpdate] : [],
      });
    // 2. send it in chunks: every database call is one all-or-nothing transaction, and the API times out after
    //    8 seconds. If a later chunk fails, running the same file again skips what is already in.
    const summary = { ...buildSummary(plan, 0), lists: undefined };
    const history = plan.history.map((h) => ({ code: h.code, date: h.date, note: h.note }));
    const TASK_CHUNK = 40,
      HISTORY_CHUNK = 150;
    const chunks: { tasks: typeof tasks; history: typeof history }[] = [];
    for (let i = 0; i < tasks.length; i += TASK_CHUNK)
      chunks.push({ tasks: tasks.slice(i, i + TASK_CHUNK), history: [] });
    for (let i = 0; i < history.length; i += HISTORY_CHUNK)
      chunks.push({ tasks: [], history: history.slice(i, i + HISTORY_CHUNK) });
    if (!chunks.length) chunks.push({ tasks: [], history: [] });
    let historyDone = 0;
    for (const [i, c] of chunks.entries()) {
      const r = await sb.rpc("import_batch", {
        p: {
          file_name: fileName,
          tasks: c.tasks,
          history: c.history,
          summary,
          record: i === chunks.length - 1,
        },
      });
      if (r.error) {
        dropLookupCache();
        throw new RuleError(
          `${friendly(r.error)}${i > 0 ? " Part of the file was already imported; run the same file again to finish (rows already in are skipped)." : ""}`,
        );
      }
      historyDone += Number((r.data as { history?: number } | null)?.history ?? 0);
    }
    dropLookupCache();
    return buildSummary(plan, historyDone);
  },
};
