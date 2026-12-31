import { withoutPicture } from "./picture";
import { checkMemberChange, migrateMember } from "./access";
import { addDays, dateInPK, diffDays, fmtDate, nowISO, todayPK } from "./dates";
import type {
  ActivityEntry,
  AuditEntry,
  BandKey,
  Category,
  Company,
  Project,
  Subtask,
  SubtaskRow,
  EventType,
  Flag,
  ImportBatch,
  Member,
  Priority,
  Role,
  Scope,
  Settings,
  Source,
  Status,
  SystemKey,
  Task,
  TaskFilters,
  TaskUpdate,
  TaskView,
} from "./types";

/* ------------------------------------------------------------------ */
/* Local persisted database. Same shapes and rules as the Postgres     */
/* schema in docs/database/schema.sql, so the data layer can be swapped */
/* for Supabase without touching the UI.                               */
/* ------------------------------------------------------------------ */

export interface DB {
  version: 1;
  companies: Company[];
  projects: Project[];
  subtasks: Subtask[];
  categories: Category[];
  priorities: Priority[];
  statuses: Status[];
  members: Member[];
  tasks: Task[];
  updates: TaskUpdate[];
  activity: ActivityEntry[];
  audit: AuditEntry[];
  settings: Settings;
  batches: ImportBatch[];
}

export class RuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "RuleError";
  }
}

const KEY = "ops.db.v1";
let db: DB | null = null;
let persistTimer: ReturnType<typeof setTimeout> | null = null;
let useStorage = true;
const listeners = new Set<() => void>();
const idemKeys = new Map<string, string>();

export const uid = () =>
  typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : "id-" + Math.random().toString(36).slice(2) + Date.now().toString(36);

export function seed(): DB {
  const co: Company = {
    id: uid(),
    name: "Default Company",
    short_code: "DEF",
    is_default: true,
    is_active: true,
    sort_order: 1,
  };
  const cat = (name: string, icon: string, color: string, i: number): Category => ({
    id: uid(),
    name,
    icon,
    color,
    is_active: true,
    sort_order: i,
  });
  const categories = [
    cat("Admin & Ops", "Briefcase", "#4388d6", 1),
    cat("Branding & Marketing", "Megaphone", "#d99a35", 2),
    cat("Sales & Reports", "TrendingUp", "#26966f", 3),
    cat("Finance & Bills", "Wallet", "#344b68", 4),
    cat("IT & Systems", "Monitor", "#8792a2", 5),
    cat("HR & Team", "Users", "#4388d6", 6),
    cat("Reminders", "Bell", "#d9534f", 7),
  ];
  const pr = (name: string, rank: number, color: string): Priority => ({
    id: uid(),
    name,
    rank,
    color,
    is_active: true,
  });
  const st = (name: string, key: SystemKey, closed: boolean, color: string, i: number): Status => ({
    id: uid(),
    name,
    is_closed: closed,
    color,
    sort_order: i,
    is_active: true,
    system_key: key,
  });
  const m = (full_name: string, short_code: string): Member => ({
    id: uid(),
    full_name,
    short_code,
    email: null,
    user_id: uid(),
    role: "director",
    access: "super_user",
    responsible_to_id: null,
    is_active: true,
  });
  const members = [m("Ehtisham", "EHT"), m("Sir Munir", "SM")];
  return {
    version: 1,
    companies: [co],
    projects: [],
    subtasks: [],
    categories,
    priorities: [pr("High", 1, "#d9534f"), pr("Medium", 2, "#d99a35"), pr("Low", 3, "#8792a2")],
    statuses: [
      st("Not Started", "not_started", false, "#8792a2", 1),
      st("In Progress", "in_progress", false, "#4388d6", 2),
      st("Pending", "pending", false, "#d99a35", 3),
      st("Waiting on Others", "waiting", false, "#d99a35", 4),
      st("On Hold", "on_hold", false, "#8792a2", 5),
      st("Completed", "completed", true, "#26966f", 6),
      st("Shifted to MJT", "shifted_mjt", true, "#8792a2", 7),
      st("Cancelled", "cancelled", true, "#8792a2", 8),
    ],
    members,
    tasks: [],
    updates: [],
    activity: [],
    audit: [],
    batches: [],
    settings: {
      task_code_prefix: "T-",
      next_task_number: 1,
      due_soon_days: 7,
      stale_update_days: 14,
      long_pending_days: 60,
    },
  };
}

export function getDB(): DB {
  if (db) return db;
  if (typeof window !== "undefined" && useStorage) {
    try {
      const raw = window.localStorage.getItem(KEY);
      if (raw) {
        db = JSON.parse(raw) as DB;
        db.members.forEach(migrateMember);
        db.projects ??= [];
        db.subtasks ??= [];
        db.tasks.forEach((t) => (t.project_id ??= null));
        return db;
      }
    } catch {
      /* fall through to seed */
    }
  }
  db = seed();
  persist(true);
  return db;
}
/** Tests: start from a fresh in-memory database. */
export function resetDB(next?: DB, opts?: { storage?: boolean }) {
  useStorage = opts?.storage ?? false;
  idemKeys.clear();
  db = next ?? seed();
  emit();
  return db;
}
export function wipeLocalData() {
  if (typeof window !== "undefined") window.localStorage.removeItem(KEY);
  db = null;
  idemKeys.clear();
  emit();
}
function persist(now = false) {
  if (typeof window === "undefined" || !useStorage) return;
  const run = () => {
    persistTimer = null;
    try {
      window.localStorage.setItem(KEY, JSON.stringify(db));
    } catch (e) {
      console.error("Could not save local data", e);
    }
  };
  if (now) return run();
  if (!persistTimer) persistTimer = setTimeout(run, 120);
}
if (typeof window !== "undefined") {
  window.addEventListener("beforeunload", () => {
    if (persistTimer) {
      clearTimeout(persistTimer);
      persistTimer = null;
      try {
        window.localStorage.setItem(KEY, JSON.stringify(db));
      } catch {
        /* ignore */
      }
    }
  });
}
export function subscribe(fn: () => void) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
let version = 0;
export const getVersion = () => version;
function emit() {
  version++;
  listeners.forEach((l) => l());
}
function commit() {
  persist();
  emit();
}

/* ------------------------------------------------------------------ */
/* Lookups                                                             */
/* ------------------------------------------------------------------ */
export const byId = <T extends { id: string }>(arr: T[], id: string | null | undefined) =>
  arr.find((x) => x.id === id);
export const statusByKey = (k: SystemKey) => getDB().statuses.find((s) => s.system_key === k)!;
export const memberName = (id?: string | null) =>
  id ? (byId(getDB().members, id)?.full_name ?? "—") : "—";

/* ------------------------------------------------------------------ */
/* Derived fields (tasks_v)                                            */
/* ------------------------------------------------------------------ */
export function bandFor(days: number): BandKey {
  if (days <= 7) return "0-7";
  if (days <= 30) return "8-30";
  if (days <= 60) return "31-60";
  if (days <= 90) return "61-90";
  return "90+";
}
export function flagFor(closed: boolean, due: string | null, today: string, soon: number): Flag {
  if (closed) return "Closed";
  if (!due) return "Set Due Date";
  if (due < today) return "Overdue";
  if (due <= addDays(today, soon)) return "Due This Week";
  return "On Track";
}

export function enrich(t: Task, d: DB = getDB(), today = todayPK()): TaskView {
  const status = byId(d.statuses, t.status_id);
  const cat = byId(d.categories, t.category_id);
  const co = byId(d.companies, t.company_id);
  const who = byId(d.members, t.assigned_to_id);
  const pri = byId(d.priorities, t.priority_id);
  const closed = !!status?.is_closed;
  const s = d.settings;
  const days_open = Math.max(0, diffDays(t.closed_on ?? today, t.raised_date));
  const flag = flagFor(closed, t.due_date, today, s.due_soon_days);
  const lastTouch = t.latest_update_at ?? t.created_at;
  const staleCut = addDays(today, -s.stale_update_days);
  const is_stale = !closed && dateInPK(lastTouch) < staleCut;
  const is_long_pending = !closed && days_open > s.long_pending_days;
  const rank = pri?.rank ?? 9;
  const sort_rank: TaskView["sort_rank"] = closed
    ? 5
    : flag === "Overdue"
      ? 1
      : flag === "Due This Week"
        ? 2
        : rank === 1
          ? 3
          : 4;
  return {
    ...t,
    state: closed ? "Closed" : "Open",
    days_open,
    flag,
    ageing_band: closed ? null : bandFor(days_open),
    responsible_to_id: who?.responsible_to_id ?? null,
    responsible_to_name:
      (who?.responsible_to_id && byId(getDB().members, who.responsible_to_id)?.full_name) || null,
    is_stale,
    is_long_pending,
    sort_rank,
    category_name: cat?.name ?? "—",
    category_icon: cat?.icon ?? "Briefcase",
    category_color: cat?.color ?? "#8792a2",
    company_name: co?.name ?? "—",
    project_name: (t.project_id && byId(d.projects, t.project_id)?.name) || null,
    subtask_total: d.subtasks.filter((x) => x.task_id === t.id).length,
    subtask_done: d.subtasks.filter((x) => x.task_id === t.id && x.is_done).length,
    assignee_name: who?.full_name ?? "—",
    assignee_code: who?.short_code ?? "—",
    priority_name: pri?.name ?? "—",
    priority_rank: rank,
    priority_color: pri?.color ?? "#8792a2",
    status_name: status?.name ?? "—",
    status_color: status?.color ?? "#8792a2",
    status_key: status?.system_key ?? null,
    status_closed: closed,
    latest_update_author: t.latest_update_by ? memberName(t.latest_update_by) : null,
  };
}

/* ------------------------------------------------------------------ */
/* Permissions (RLS equivalents)                                       */
/* ------------------------------------------------------------------ */
export const isAdmin = (r: Role) => r === "admin";
const isManagerTier = (r: Role) => r === "admin" || r === "manager";
const hasSubtaskOn = (scope: Scope, t: Task) =>
  getDB().subtasks.some((x) => x.task_id === t.id && x.assigned_to_id === scope.memberId);
/** Everyone signed in sees every task. What they may change is a separate question: see canWriteTask. */
export function canSeeTask(scope: Scope, _t: Task) {
  void _t;
  return !!scope.memberId;
}
/** Changing the task itself (not just seeing it). */
export function canWriteTask(scope: Scope, t: Task) {
  return (
    scope.role !== "guest" && (isManagerTier(scope.role) || t.assigned_to_id === scope.memberId)
  );
}
export function scopedTasks(scope: Scope, d: DB = getDB()) {
  return d.tasks.filter((t) => !t.is_deleted && canSeeTask(scope, t));
}
function need(cond: boolean, msg = "You don't have permission to do that.") {
  if (!cond) throw new RuleError(msg);
}
function actorOf(scope: Scope) {
  const m = byId(getDB().members, scope.memberId);
  if (!m) throw new RuleError("Your account is not linked to a team member.");
  return m;
}

/* ------------------------------------------------------------------ */
/* Logging                                                             */
/* ------------------------------------------------------------------ */
function log(
  d: DB,
  t: Task,
  event_type: EventType,
  description: string,
  actor: string | null,
  extra: {
    field_name?: string;
    old_value?: string | null;
    new_value?: string | null;
    source?: Source;
    at?: string;
  } = {},
) {
  d.activity.push({
    id: uid(),
    task_id: t.id,
    task_code: t.task_code,
    task_title: t.title,
    event_type,
    field_name: extra.field_name ?? null,
    old_value: extra.old_value ?? null,
    new_value: extra.new_value ?? null,
    description,
    occurred_at: extra.at ?? nowISO(),
    actor_id: actor,
    source: extra.source ?? "app",
  });
}
export function audit(
  entity: string,
  entity_id: string | null,
  action: string,
  old_value: unknown,
  new_value: unknown,
  actor: string | null,
) {
  getDB().audit.push({
    id: uid(),
    entity,
    entity_id,
    action,
    old_value: withoutPicture(old_value),
    new_value: withoutPicture(new_value),
    actor_id: actor,
    occurred_at: nowISO(),
  });
}

/* ------------------------------------------------------------------ */
/* Task code generation                                                */
/* ------------------------------------------------------------------ */
export function formatCode(prefix: string, n: number) {
  return prefix + String(n).padStart(3, "0");
}
export function codeNumber(code: string): number {
  const m = /(\d+)\s*$/.exec(code);
  return m ? parseInt(m[1], 10) : 0;
}
function takeNextCode(d: DB): string {
  // Postgres: SELECT … FOR UPDATE on app_settings inside the BEFORE INSERT trigger.
  const max = d.tasks.reduce((a, t) => Math.max(a, codeNumber(t.task_code)), 0);
  let n = Math.max(d.settings.next_task_number, max + 1);
  let code = formatCode(d.settings.task_code_prefix, n);
  while (d.tasks.some((t) => t.task_code === code)) {
    n++;
    code = formatCode(d.settings.task_code_prefix, n);
  }
  d.settings.next_task_number = n + 1;
  return code;
}
export function syncNextNumber(d: DB) {
  const max = d.tasks.reduce((a, t) => Math.max(a, codeNumber(t.task_code)), 0);
  d.settings.next_task_number = Math.max(d.settings.next_task_number, max + 1);
}

/* ------------------------------------------------------------------ */
/* Task writes                                                         */
/* ------------------------------------------------------------------ */
export interface NewTaskInput {
  title: string;
  details: string;
  category_id: string;
  company_id: string;
  /** optional; when set, the task takes the project's company */
  project_id?: string | null;
  assigned_to_id: string;
  priority_id: string;
  status_id: string;
  due_date?: string | null;
  raised_date?: string;
  /** subtasks to create with the task */
  subtasks?: { title: string; assigned_to_id: string }[];
  latest_update?: string | null;
  next_step?: string | null;
  mjt_job_id?: string | null;
  legacy_s_no?: string | null;
  /** "voice" marks a task made from a voice message */
  source?: Source;
}
const clean = (s?: string | null) => {
  const v = (s ?? "").trim();
  return v ? v : null;
};

export function validateCommon(
  d: DB,
  i: {
    title?: string;
    details?: string;
    category_id?: string;
    company_id?: string;
    project_id?: string | null;
    assigned_to_id?: string;
    priority_id?: string;
    status_id?: string;
  },
) {
  if (i.title !== undefined && !i.title.trim()) throw new RuleError("Task title is required.");
  if (i.details !== undefined && !i.details.trim())
    throw new RuleError("Details / action is required.");
  if (i.category_id !== undefined && !byId(d.categories, i.category_id))
    throw new RuleError("Choose a category.");
  if (i.company_id !== undefined && !byId(d.companies, i.company_id))
    throw new RuleError("Choose a company.");
  if (i.project_id) {
    const pj = byId(d.projects, i.project_id);
    if (!pj) throw new RuleError("Choose a project.");
    if (i.company_id !== undefined && pj.company_id !== i.company_id)
      throw new RuleError("The task's company must be the project's company.");
  }
  if (i.assigned_to_id !== undefined && !byId(d.members, i.assigned_to_id))
    throw new RuleError("Choose who it is assigned to.");
  if (i.priority_id !== undefined && !byId(d.priorities, i.priority_id))
    throw new RuleError("Choose a priority.");
  if (i.status_id !== undefined && !byId(d.statuses, i.status_id))
    throw new RuleError("Choose a status.");
}

export function createTask(
  scope: Scope,
  input: NewTaskInput,
  opts: { idempotencyKey?: string; allowDueBeforeRaised?: boolean } = {},
): TaskView {
  const d = getDB();
  const actor = actorOf(scope);
  need(isManagerTier(scope.role), "Your role cannot create tasks.");
  if (opts.idempotencyKey) {
    const existing = idemKeys.get(opts.idempotencyKey);
    const t = existing && d.tasks.find((x) => x.id === existing);
    if (t) return enrich(t, d);
  }
  // a task in a project always carries the project's company
  const project = input.project_id ? byId(d.projects, input.project_id) : undefined;
  if (input.project_id && !project) throw new RuleError("Choose a project.");
  if (project) input = { ...input, company_id: project.company_id };
  validateCommon(d, input);
  for (const st of input.subtasks ?? []) {
    if (!st.title.trim()) throw new RuleError("Give every subtask an activity.");
    if (!byId(d.members, st.assigned_to_id))
      throw new RuleError("Choose who each subtask is assigned to.");
  }
  const today = todayPK();
  const raised = input.raised_date ?? today;
  const due = clean(input.due_date);
  if (due && due < raised && !(opts.allowDueBeforeRaised && isAdmin(scope.role)))
    throw new RuleError("Due date can't be before the raised date.");
  const status = byId(d.statuses, input.status_id)!;
  if (status.is_closed) throw new RuleError("A new task can't start in a closed status.");
  const now = nowISO();
  const t: Task = {
    id: uid(),
    task_code: takeNextCode(d),
    legacy_s_no: clean(input.legacy_s_no),
    title: input.title.trim(),
    details: input.details.trim(),
    category_id: input.category_id,
    company_id: input.company_id,
    project_id: project?.id ?? null,
    assigned_to_id: input.assigned_to_id,
    priority_id: input.priority_id,
    status_id: input.status_id,
    raised_date: raised,
    due_date: due,
    closed_on: null,
    latest_update: null,
    latest_update_at: null,
    latest_update_by: null,
    next_step: clean(input.next_step),
    mjt_job_id: clean(input.mjt_job_id),
    created_by: actor.id,
    updated_by: actor.id,
    created_at: now,
    updated_at: now,
    is_deleted: false,
    source: input.source ?? "app",
  };
  d.tasks.push(t);
  if (opts.idempotencyKey) idemKeys.set(opts.idempotencyKey, t.id);
  log(d, t, "created", `Task created by ${actor.full_name}`, actor.id, { at: now });
  const note = clean(input.latest_update);
  if (note) pushUpdate(d, t, note, actor.id, "app", now);
  for (const st of input.subtasks ?? [])
    pushSubtask(d, t, st.title, st.assigned_to_id, actor.id, now);
  commit();
  return enrich(t, d);
}

function pushUpdate(
  d: DB,
  t: Task,
  note: string,
  actor: string | null,
  source: Source,
  at: string,
) {
  const u: TaskUpdate = {
    id: uid(),
    task_id: t.id,
    note,
    update_date: at,
    created_by: actor,
    source,
    created_at: nowISO(),
  };
  d.updates.push(u);
  if (!t.latest_update_at || at >= t.latest_update_at) {
    t.latest_update = note;
    t.latest_update_at = at;
    t.latest_update_by = actor;
  }
  log(d, t, "progress_added", note, actor, { source, at });
  return u;
}

export function addProgress(scope: Scope, taskId: string, note: string, asCorrection = false) {
  const d = getDB();
  const actor = actorOf(scope);
  const t = d.tasks.find((x) => x.id === taskId && !x.is_deleted);
  need(!!t && canSeeTask(scope, t));
  need(scope.role !== "guest", "Guests have read-only access.");
  // anyone working on the task (including a subtask assignee) can add a progress note; seeing it is not enough
  need(canAddSubtask(scope, t!), "Only people working on this task can add an update.");
  const text = note.trim();
  if (!text) throw new RuleError("Write the update first.");
  const body = asCorrection && isAdmin(scope.role) ? `Correction: ${text}` : text;
  pushUpdate(d, t!, body, actor.id, "app", nowISO());
  t!.updated_at = nowISO();
  t!.updated_by = actor.id;
  commit();
  return enrich(t!, d);
}

const TRACKED: { key: keyof Task; label: string }[] = [
  { key: "title", label: "Title" },
  { key: "details", label: "Details" },
  { key: "category_id", label: "Category" },
  { key: "company_id", label: "Company" },
  { key: "project_id", label: "Project" },
  { key: "assigned_to_id", label: "Assigned To" },
  { key: "priority_id", label: "Priority" },
  { key: "status_id", label: "Status" },
  { key: "due_date", label: "Due Date" },
  { key: "next_step", label: "Next Step" },
  { key: "mjt_job_id", label: "MJT Job ID" },
];
function human(d: DB, key: keyof Task, v: unknown): string {
  if (v === null || v === undefined || v === "") return "—";
  const s = String(v);
  switch (key) {
    case "category_id":
      return byId(d.categories, s)?.name ?? s;
    case "company_id":
      return byId(d.companies, s)?.name ?? s;
    case "project_id":
      return byId(d.projects, s)?.name ?? s;
    case "assigned_to_id":
      return byId(d.members, s)?.full_name ?? s;
    case "priority_id":
      return byId(d.priorities, s)?.name ?? s;
    case "status_id":
      return byId(d.statuses, s)?.name ?? s;
    case "due_date":
      return fmtDate(s);
    default:
      return s;
  }
}

export type TaskPatch = Partial<
  Pick<
    Task,
    | "title"
    | "details"
    | "category_id"
    | "company_id"
    | "project_id"
    | "assigned_to_id"
    | "priority_id"
    | "status_id"
    | "due_date"
    | "next_step"
    | "mjt_job_id"
    | "raised_date"
  >
>;
export interface UpdateOpts {
  reason?: string;
  closedOn?: string;
  allowDueBeforeRaised?: boolean;
}

export function updateTask(
  scope: Scope,
  taskId: string,
  patch: TaskPatch,
  opts: UpdateOpts = {},
): TaskView {
  const d = getDB();
  const actor = actorOf(scope);
  const t = d.tasks.find((x) => x.id === taskId && !x.is_deleted);
  need(!!t && canSeeTask(scope, t), "Task not found.");
  need(scope.role !== "guest", "Guests have read-only access.");
  need(
    canWriteTask(scope, t!),
    "Only the person this task is assigned to, or a manager, can change it.",
  );
  if (scope.role === "user")
    need(
      patch.assigned_to_id === undefined || patch.assigned_to_id === t!.assigned_to_id,
      "You can't reassign tasks.",
    );
  const before: Task = { ...t! };
  const next: Task = { ...t! };
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    (next as unknown as Record<string, unknown>)[k] =
      typeof v === "string"
        ? k === "next_step" || k === "mjt_job_id" || k === "due_date"
          ? clean(v)
          : v.trim()
        : v;
  }
  // choosing a project moves the task to the project's company
  if (
    patch.project_id &&
    patch.project_id !== before.project_id &&
    patch.company_id === undefined
  ) {
    const pj = byId(d.projects, patch.project_id);
    if (pj) next.company_id = pj.company_id;
  }
  validateCommon(d, next);
  if (next.project_id) {
    const pj = byId(d.projects, next.project_id);
    if (pj && pj.company_id !== next.company_id)
      throw new RuleError("The task's company must be the project's company.");
  }
  if (
    next.due_date &&
    next.due_date < next.raised_date &&
    next.due_date !== before.due_date &&
    !(opts.allowDueBeforeRaised && isAdmin(scope.role))
  )
    throw new RuleError("Due date can't be before the raised date.");

  const oldStatus = byId(d.statuses, before.status_id)!;
  const newStatus = byId(d.statuses, next.status_id)!;
  const statusChanged = before.status_id !== next.status_id;
  const today = todayPK();

  if (statusChanged) {
    if (newStatus.system_key === "shifted_mjt" && !next.mjt_job_id)
      throw new RuleError("MJT Job ID is required to shift a task to MJT.");
    if (newStatus.system_key === "cancelled" && !opts.reason?.trim())
      throw new RuleError("Add a short reason to cancel this task.");
  }
  // a task that has subtasks is closed only by the person it is assigned to (or an admin)
  if (
    statusChanged &&
    !oldStatus.is_closed &&
    newStatus.is_closed &&
    d.subtasks.some((x) => x.task_id === before.id) &&
    !(isAdmin(scope.role) || scope.memberId === before.assigned_to_id)
  )
    throw new RuleError(
      `Only ${memberName(before.assigned_to_id)}, who this task is assigned to, can close it because it has subtasks.`,
    );
  let closedOn = before.closed_on;
  if (statusChanged) {
    if (!oldStatus.is_closed && newStatus.is_closed) {
      closedOn = today;
      if (opts.closedOn) {
        need(isAdmin(scope.role), "Only an admin can backdate a closure.");
        closedOn = opts.closedOn;
      }
      if (closedOn < next.raised_date)
        throw new RuleError("Closed date can't be before the raised date.");
    } else if (oldStatus.is_closed && !newStatus.is_closed) {
      closedOn = null;
    }
  }
  next.closed_on = closedOn;
  if (next.closed_on && next.closed_on < next.raised_date)
    throw new RuleError("Closed date can't be before the raised date.");
  if (!!next.closed_on !== newStatus.is_closed)
    throw new RuleError("Closed date must be set exactly when the status is closed.");

  const now = nowISO();
  next.updated_at = now;
  next.updated_by = actor.id;
  const changes = TRACKED.filter((f) => before[f.key] !== next[f.key]);
  Object.assign(t!, next);

  for (const c of changes) {
    const o = human(d, c.key, before[c.key]);
    const n = human(d, c.key, next[c.key]);
    if (c.key === "status_id") {
      if (!oldStatus.is_closed && newStatus.is_closed)
        log(d, t!, "closed", `Closed: ${o} → ${n}`, actor.id, {
          field_name: c.label,
          old_value: o,
          new_value: n,
          at: now,
        });
      else if (oldStatus.is_closed && !newStatus.is_closed)
        log(
          d,
          t!,
          "reopened",
          `Reopened: ${o} → ${n} (was closed on ${fmtDate(before.closed_on)})`,
          actor.id,
          { field_name: c.label, old_value: fmtDate(before.closed_on), new_value: n, at: now },
        );
      else
        log(d, t!, "status_changed", `Status: ${o} → ${n}`, actor.id, {
          field_name: c.label,
          old_value: o,
          new_value: n,
          at: now,
        });
    } else {
      log(d, t!, "field_changed", `${c.label}: ${o} → ${n}`, actor.id, {
        field_name: c.label,
        old_value: o,
        new_value: n,
        at: now,
      });
    }
  }
  if (statusChanged && newStatus.system_key === "cancelled" && opts.reason?.trim())
    pushUpdate(d, t!, `Cancelled: ${opts.reason.trim()}`, actor.id, "app", now);
  commit();
  return enrich(t!, d);
}

export function reopenTask(scope: Scope, taskId: string, statusId?: string) {
  const d = getDB();
  const target = statusId ?? statusByKey("in_progress").id;
  return updateTask(scope, taskId, { status_id: target });
}

export function softDeleteTask(scope: Scope, taskId: string) {
  need(isAdmin(scope.role));
  const d = getDB();
  const t = d.tasks.find((x) => x.id === taskId && !x.is_deleted);
  need(!!t, "Task not found.");
  t!.is_deleted = true;
  t!.updated_at = nowISO();
  t!.updated_by = scope.memberId;
  log(d, t!, "deleted", `Task deleted by ${memberName(scope.memberId)}`, scope.memberId);
  commit();
}

/* ------------------------------------------------------------------ */
/* Filtering / listing                                                 */
/* ------------------------------------------------------------------ */
function inRange(v: string | null, from?: string, to?: string) {
  if (!from && !to) return true;
  if (!v) return false;
  return (!from || v >= from) && (!to || v <= to);
}
export function matchesFilters(t: TaskView, f: TaskFilters, today = todayPK()): boolean {
  if (f.state === "open" && t.state !== "Open") return false;
  if (f.state === "closed" && t.state !== "Closed") return false;
  if (f.statusIds?.length && !f.statusIds.includes(t.status_id)) return false;
  if (f.categoryId && t.category_id !== f.categoryId) return false;
  if (f.companyId && t.company_id !== f.companyId) return false;
  if (f.projectId && t.project_id !== f.projectId) return false;
  if (f.assigneeId && t.assigned_to_id !== f.assigneeId) return false;
  if (f.priorityId && t.priority_id !== f.priorityId) return false;
  if (f.flag && t.flag !== f.flag) return false;
  if (f.responsibleToId === "none") {
    if (t.responsible_to_id) return false;
  } else if (f.responsibleToId && t.responsible_to_id !== f.responsibleToId) return false;
  if (f.band && t.ageing_band !== f.band) return false;
  if (f.stale && !t.is_stale) return false;
  if (f.longPending && !t.is_long_pending) return false;
  if (!inRange(t.due_date, f.dueFrom, f.dueTo)) return false;
  if (!inRange(t.raised_date, f.raisedFrom, f.raisedTo)) return false;
  if (!inRange(t.closed_on, f.closedFrom, f.closedTo)) return false;
  if (
    f.closedWithinDays !== undefined &&
    !(t.closed_on && t.closed_on >= addDays(today, -f.closedWithinDays))
  )
    return false;
  if (f.q?.trim()) {
    const hay = [t.task_code, t.title, t.details, t.latest_update, t.mjt_job_id, t.legacy_s_no]
      .filter(Boolean)
      .join("\n")
      .toLowerCase();
    for (const part of f.q.toLowerCase().split(/\s+/).filter(Boolean))
      if (!hay.includes(part)) return false;
  }
  return true;
}

export function allViews(scope: Scope): TaskView[] {
  const d = getDB();
  const today = todayPK();
  return scopedTasks(scope, d).map((t) => enrich(t, d, today));
}

const cmpStr = (a: string, b: string) =>
  a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });
const cmpDue = (a: string | null, b: string | null) =>
  a === b ? 0 : !a ? 1 : !b ? -1 : a < b ? -1 : 1;
export function defaultSort(a: TaskView, b: TaskView) {
  return (
    a.sort_rank - b.sort_rank ||
    cmpDue(a.due_date, b.due_date) ||
    a.priority_rank - b.priority_rank ||
    cmpStr(a.task_code, b.task_code)
  );
}
export function sortViews(
  rows: TaskView[],
  key: SortKeyT = "default",
  dir: "asc" | "desc" = "asc",
) {
  const m = dir === "desc" ? -1 : 1;
  const get: Record<string, (a: TaskView, b: TaskView) => number> = {
    default: defaultSort,
    code: (a, b) => cmpStr(a.task_code, b.task_code),
    title: (a, b) => cmpStr(a.title, b.title),
    category: (a, b) => cmpStr(a.category_name, b.category_name),
    company: (a, b) => cmpStr(a.company_name, b.company_name),
    assignee: (a, b) => cmpStr(a.assignee_name, b.assignee_name),
    priority: (a, b) => a.priority_rank - b.priority_rank,
    status: (a, b) => cmpStr(a.status_name, b.status_name),
    due: (a, b) => cmpDue(a.due_date, b.due_date),
    days: (a, b) => a.days_open - b.days_open,
    raised: (a, b) => cmpStr(a.raised_date, b.raised_date),
    latest: (a, b) => cmpStr(a.latest_update_at ?? "", b.latest_update_at ?? ""),
  };
  const fn = get[key] ?? defaultSort;
  return [...rows].sort((a, b) =>
    key === "default" ? fn(a, b) : m * fn(a, b) || defaultSort(a, b),
  );
}
type SortKeyT = import("./types").SortKey;

export function queryTasks(
  scope: Scope,
  f: TaskFilters,
  o: { sort?: SortKeyT; dir?: "asc" | "desc"; page?: number; pageSize?: number } = {},
) {
  const today = todayPK();
  const all = allViews(scope).filter((t) => matchesFilters(t, f, today));
  const sorted = sortViews(all, o.sort ?? "default", o.dir ?? "asc");
  const size = o.pageSize ?? 50;
  const page = Math.max(1, o.page ?? 1);
  return {
    total: sorted.length,
    rows: sorted.slice((page - 1) * size, page * size),
    page,
    pageSize: size,
  };
}
export function getTaskByCode(scope: Scope, code: string): TaskView | null {
  const d = getDB();
  const t = d.tasks.find((x) => x.task_code.toLowerCase() === code.toLowerCase() && !x.is_deleted);
  return t && canSeeTask(scope, t) ? enrich(t, d) : null;
}

/* ------------------------------------------------------------------ */
/* Timeline / activity                                                 */
/* ------------------------------------------------------------------ */
export interface FeedItem {
  id: string;
  kind: "update" | "event";
  task_id: string;
  task_code: string;
  task_title: string;
  event_type: EventType;
  description: string;
  note?: string;
  field_name: string | null;
  old_value: string | null;
  new_value: string | null;
  at: string;
  actor_id: string | null;
  actor_name: string;
  source: Source;
}
export function feedFor(scope: Scope, taskId?: string): FeedItem[] {
  const d = getDB();
  const visible = new Map(scopedTasks(scope, d).map((t) => [t.id, t]));
  const items: FeedItem[] = [];
  for (const a of d.activity) {
    if (a.event_type === "progress_added") continue; // shown from task_updates below
    if (taskId && a.task_id !== taskId) continue;
    if (!visible.has(a.task_id) && !(scope.role === "admin")) continue;
    if (!taskId && !visible.has(a.task_id)) continue;
    items.push({
      id: a.id,
      kind: "event",
      task_id: a.task_id,
      task_code: a.task_code,
      task_title: a.task_title,
      event_type: a.event_type,
      description: a.description,
      field_name: a.field_name,
      old_value: a.old_value,
      new_value: a.new_value,
      at: a.occurred_at,
      actor_id: a.actor_id,
      actor_name: memberName(a.actor_id),
      source: a.source,
    });
  }
  for (const u of d.updates) {
    if (taskId && u.task_id !== taskId) continue;
    const t = d.tasks.find((x) => x.id === u.task_id);
    if (!t || !visible.has(t.id)) continue;
    items.push({
      id: u.id,
      kind: "update",
      task_id: t.id,
      task_code: t.task_code,
      task_title: t.title,
      event_type: "progress_added",
      description: "Progress update",
      note: u.note,
      field_name: null,
      old_value: null,
      new_value: null,
      at: u.update_date,
      actor_id: u.created_by,
      actor_name: memberName(u.created_by),
      source: u.source,
    });
  }
  return items.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : 0));
}

/* ------------------------------------------------------------------ */
/* Settings & lookups CRUD (admin). Every change writes audit_log.      */
/* ------------------------------------------------------------------ */
type Cfg = "companies" | "projects" | "categories" | "priorities" | "statuses" | "members";
export function saveLookup<T extends { id: string }>(
  scope: Scope,
  table: Cfg,
  row: Partial<T> & { id?: string },
): T {
  need(isAdmin(scope.role));
  const d = getDB();
  const list = d[table] as unknown as T[];
  const nameOf = (r: unknown) =>
    (
      (r as { name?: string; full_name?: string }).name ??
      (r as { full_name?: string }).full_name ??
      ""
    )
      .trim()
      .toLowerCase();
  const incoming = row as Record<string, unknown>;
  const label = (incoming.name ?? incoming.full_name ?? "") as string;
  if (!String(label).trim()) throw new RuleError("A name is required.");
  const dupe = list.find(
    (x) => x.id !== row.id && nameOf(x) === String(label).trim().toLowerCase(),
  );
  if (dupe) throw new RuleError(`"${String(label).trim()}" already exists.`);
  if (table === "projects") {
    const cur = row.id ? (list as unknown as Project[]).find((x) => x.id === row.id) : undefined;
    const next = { ...cur, ...(row as Partial<Project>) } as Project;
    if (!next.company_id || !byId(d.companies, next.company_id))
      throw new RuleError("Choose the company this project belongs to.");
    if (next.assigned_to_id && !byId(d.members, next.assigned_to_id))
      throw new RuleError("Choose a team member for the project lead.");
    // tasks keep their project's company, so a project can't move to another company once it has tasks
    if (cur && cur.company_id !== next.company_id && d.tasks.some((t) => t.project_id === cur.id))
      throw new RuleError("This project has tasks, so it can't move to another company.");
    (row as Partial<Project>).assigned_to_id = next.assigned_to_id ?? null;
  }
  if (table === "companies") {
    const cos = list as unknown as Company[];
    const before = row.id ? cos.find((c) => c.id === row.id) : undefined;
    const next = { ...before, ...(row as Partial<Company>) } as Company;
    const others = cos.filter((c) => c.id !== row.id);
    // exactly one default: the first company is the default; turning it on elsewhere moves it
    if (before?.is_default && (row as Partial<Company>).is_default === false)
      throw new RuleError("Choose another company as the default instead.");
    if (!others.some((c) => c.is_default && c.is_active) && next.is_active !== false)
      next.is_default = true;
    if (next.is_default && next.is_active === false)
      throw new RuleError("Make another company the default before deactivating this one.");
    if (next.is_default) for (const c of others) c.is_default = false;
    (row as Partial<Company>).is_default = !!next.is_default;
  }
  if (table === "members") {
    const cand = row.id
      ? list.map((x) =>
          x.id === row.id ? ({ ...x, ...row } as unknown as Member) : (x as unknown as Member),
        )
      : [...(list as unknown as Member[]), row as unknown as Member];
    const after = cand.find((m) => (row.id ? m.id === row.id : m === (row as unknown as Member)))!;
    const before = row.id ? (list as unknown as Member[]).find((m) => m.id === row.id) : undefined;
    const why = checkMemberChange(
      scope,
      before,
      { ...after, access: after.access ?? "member" },
      d.members,
    );
    if (why) throw new RuleError(why);
  }
  let saved: T;
  if (row.id) {
    const idx = list.findIndex((x) => x.id === row.id);
    need(idx >= 0, "Not found.");
    const old = list[idx];
    if (table === "statuses") {
      const o = old as unknown as Status;
      if (o.system_key && incoming.is_closed !== undefined && incoming.is_closed !== o.is_closed)
        throw new RuleError("System statuses can't change between open and closed.");
    }
    saved = { ...old, ...row } as T;
    list[idx] = saved;
    audit(table, saved.id, "update", old, saved, scope.memberId);
  } else {
    saved = { ...(row as object), id: uid() } as T;
    if (table === "statuses") (saved as unknown as Status).system_key = null;
    if (table === "members") {
      const m = saved as unknown as Member;
      m.responsible_to_id = m.responsible_to_id ?? null;
      m.role = m.role ?? "user";
      m.access = m.access ?? "member";
      m.user_id = m.user_id ?? null;
    }
    list.push(saved);
    audit(table, saved.id, "create", null, saved, scope.memberId);
  }
  commit();
  return saved;
}
export function lookupInUse(
  table: "categories" | "companies" | "projects" | "priorities" | "statuses" | "members",
  id: string,
) {
  const d = getDB();
  const key = {
    categories: "category_id",
    companies: "company_id",
    projects: "project_id",
    priorities: "priority_id",
    statuses: "status_id",
    members: "assigned_to_id",
  }[table] as keyof Task;
  return d.tasks.filter((t) => !t.is_deleted && t[key] === id).length;
}
export function deleteLookup(
  scope: Scope,
  table: "categories" | "companies" | "projects" | "priorities" | "statuses",
  id: string,
) {
  need(isAdmin(scope.role));
  const d = getDB();
  const list = d[table] as unknown as { id: string; system_key?: string | null; name: string }[];
  const row = list.find((x) => x.id === id);
  need(!!row, "Not found.");
  if (table === "companies" && (row as unknown as Company).is_default)
    throw new RuleError("Make another company the default before deleting this one.");
  if (table === "statuses" && row!.system_key)
    throw new RuleError("System statuses can't be deleted.");
  if (table === "companies" && d.projects.some((p) => p.company_id === id))
    throw new RuleError("This company has projects. Move or delete them first.");
  const n = d.tasks.filter(
    (t) =>
      ({
        categories: t.category_id,
        companies: t.company_id,
        projects: t.project_id,
        priorities: t.priority_id,
        statuses: t.status_id,
      })[table] === id,
  ).length;
  if (n > 0)
    throw new RuleError(
      `${n} task${n === 1 ? " uses" : "s use"} "${row!.name}". Deactivate it instead.`,
    );
  (d[table] as unknown as unknown[]).splice(list.indexOf(row!), 1);
  audit(table, id, "delete", row, null, scope.memberId);
  commit();
}
export function reorder(
  scope: Scope,
  table: "categories" | "companies" | "projects" | "statuses",
  ids: string[],
) {
  need(isAdmin(scope.role));
  const d = getDB();
  const list = d[table] as unknown as { id: string; sort_order: number }[];
  ids.forEach((id, i) => {
    const r = list.find((x) => x.id === id);
    if (r) r.sort_order = i + 1;
  });
  audit(table, null, "reorder", null, ids, scope.memberId);
  commit();
}
export function saveSettings(scope: Scope, patch: Partial<Settings>) {
  need(isAdmin(scope.role));
  const d = getDB();
  const old = { ...d.settings };
  const n = { ...old, ...patch };
  const max = d.tasks.reduce((a, t) => Math.max(a, codeNumber(t.task_code)), 0);
  if (n.next_task_number < max + 1)
    throw new RuleError(`Next task number can't be lower than ${max + 1}.`);
  if (n.next_task_number < old.next_task_number)
    throw new RuleError("Next task number can only go up.");
  for (const k of ["due_soon_days", "stale_update_days", "long_pending_days"] as const)
    if (!Number.isInteger(n[k]) || n[k] < 1)
      throw new RuleError("Day thresholds must be whole numbers of 1 or more.");
  if (!n.task_code_prefix.trim()) throw new RuleError("Task ID prefix is required.");
  d.settings = n;
  audit("app_settings", null, "update", old, n, scope.memberId);
  commit();
}

export function dbCommit() {
  commit();
}
export function addBatch(b: ImportBatch) {
  getDB().batches.push(b);
  commit();
}

/** Replace the whole database atomically (used by the import commit: all-or-nothing). */
export function applyDB(next: DB) {
  db = next;
  commit();
}
export function cloneDB(): DB {
  return JSON.parse(JSON.stringify(getDB())) as DB;
}

// Development-only hook so demo data can be created from the browser console / test scripts.
if (typeof window !== "undefined" && import.meta.env?.DEV) {
  (window as unknown as { __ops: unknown }).__ops = {
    getDB,
    createTask,
    updateTask,
    addProgress,
    wipeLocalData,
    statusByKey,
  };
}

/* ------------------------------------------------------------------ */
/* Subtasks                                                            */
/* ------------------------------------------------------------------ */
function pushSubtask(
  d: DB,
  t: Task,
  title: string,
  assignedTo: string,
  actor: string | null,
  at: string,
): Subtask {
  const st: Subtask = {
    id: uid(),
    task_id: t.id,
    title: title.trim(),
    assigned_to_id: assignedTo,
    is_done: false,
    done_at: null,
    done_by: null,
    created_by: actor,
    created_at: at,
    sort_order: d.subtasks.filter((x) => x.task_id === t.id).length + 1,
  };
  d.subtasks.push(st);
  log(d, t, "field_changed", `Subtask added: ${st.title} → ${memberName(assignedTo)}`, actor, {
    field_name: "Subtask",
    old_value: null,
    new_value: st.title,
    at,
  });
  return st;
}
const subtaskCtx = (scope: Scope, subtaskId: string) => {
  const d = getDB();
  const st = d.subtasks.find((x) => x.id === subtaskId);
  need(!!st, "Subtask not found.");
  const t = d.tasks.find((x) => x.id === st!.task_id && !x.is_deleted);
  need(!!t && canSeeTask(scope, t), "Subtask not found.");
  need(scope.role !== "guest", "Guests have read-only access.");
  return { d, st: st!, t: t! };
};

export function listSubtasks(scope: Scope, taskId: string): Subtask[] {
  const d = getDB();
  const t = d.tasks.find((x) => x.id === taskId && !x.is_deleted);
  need(!!t && canSeeTask(scope, t), "Task not found.");
  return d.subtasks.filter((x) => x.task_id === taskId).sort((a, b) => a.sort_order - b.sort_order);
}

/** Managers and admins, the task's assignee, and anyone with a subtask on it can add subtasks (to anyone). */
export function canAddSubtask(scope: Scope, t: Task) {
  return (
    scope.role !== "guest" &&
    (isManagerTier(scope.role) || t.assigned_to_id === scope.memberId || hasSubtaskOn(scope, t))
  );
}
export function addSubtask(
  scope: Scope,
  taskId: string,
  input: { title: string; assigned_to_id: string },
): Subtask {
  const d = getDB();
  const actor = actorOf(scope);
  const t = d.tasks.find((x) => x.id === taskId && !x.is_deleted);
  need(!!t && canSeeTask(scope, t), "Task not found.");
  need(scope.role !== "guest", "Guests have read-only access.");
  need(canAddSubtask(scope, t!), "You can't add subtasks to this task.");
  if (!input.title.trim()) throw new RuleError("Give the subtask an activity.");
  if (!byId(d.members, input.assigned_to_id)) throw new RuleError("Choose who it is assigned to.");
  const st = pushSubtask(d, t!, input.title, input.assigned_to_id, actor.id, nowISO());
  commit();
  return st;
}
export function updateSubtask(
  scope: Scope,
  subtaskId: string,
  patch: { title?: string; assigned_to_id?: string; is_done?: boolean },
): Subtask {
  const { d, st, t } = subtaskCtx(scope, subtaskId);
  const actor = actorOf(scope);
  const admin = isAdmin(scope.role);
  const owner = t.assigned_to_id === scope.memberId;
  const now = nowISO();
  if (patch.is_done !== undefined && patch.is_done !== st.is_done) {
    need(
      admin || owner || st.assigned_to_id === scope.memberId,
      "Only the person it is assigned to, the task owner or an admin can mark a subtask done.",
    );
    st.is_done = patch.is_done;
    st.done_at = patch.is_done ? now : null;
    st.done_by = patch.is_done ? actor.id : null;
    log(
      d,
      t,
      "field_changed",
      `${patch.is_done ? "Subtask done" : "Subtask reopened"}: ${st.title}`,
      actor.id,
      {
        field_name: "Subtask",
        old_value: patch.is_done ? "Open" : "Done",
        new_value: patch.is_done ? "Done" : "Open",
        at: now,
      },
    );
  }
  const retitle = patch.title !== undefined && patch.title.trim() !== st.title;
  const reassign = patch.assigned_to_id !== undefined && patch.assigned_to_id !== st.assigned_to_id;
  if (retitle || reassign) {
    need(
      admin || owner || st.created_by === scope.memberId,
      "Only whoever added the subtask, the task owner or an admin can change it.",
    );
    if (retitle) {
      if (!patch.title!.trim()) throw new RuleError("Give the subtask an activity.");
      st.title = patch.title!.trim();
    }
    if (reassign) {
      if (!byId(d.members, patch.assigned_to_id!))
        throw new RuleError("Choose who it is assigned to.");
      st.assigned_to_id = patch.assigned_to_id!;
      log(
        d,
        t,
        "field_changed",
        `Subtask reassigned: ${st.title} → ${memberName(st.assigned_to_id)}`,
        actor.id,
        {
          field_name: "Subtask",
          new_value: memberName(st.assigned_to_id),
          at: now,
        },
      );
    }
  }
  commit();
  return st;
}
export function deleteSubtask(scope: Scope, subtaskId: string) {
  const { d, st, t } = subtaskCtx(scope, subtaskId);
  need(
    isAdmin(scope.role) || t.assigned_to_id === scope.memberId || st.created_by === scope.memberId,
    "Only whoever added the subtask, the task owner or an admin can remove it.",
  );
  d.subtasks.splice(d.subtasks.indexOf(st), 1);
  log(d, t, "field_changed", `Subtask removed: ${st.title}`, scope.memberId, {
    field_name: "Subtask",
    old_value: st.title,
    at: nowISO(),
  });
  commit();
}
/** Subtasks assigned to the signed-in person, with their task. */
export function mySubtasks(scope: Scope): SubtaskRow[] {
  const d = getDB();
  const out: SubtaskRow[] = [];
  for (const st of d.subtasks) {
    if (st.assigned_to_id !== scope.memberId) continue;
    const t = d.tasks.find((x) => x.id === st.task_id && !x.is_deleted);
    if (!t) continue;
    out.push({
      ...st,
      task_code: t.task_code,
      task_title: t.title,
      task_closed: !!byId(d.statuses, t.status_id)?.is_closed,
    });
  }
  return out.sort(
    (a, b) => Number(a.is_done) - Number(b.is_done) || a.created_at.localeCompare(b.created_at),
  );
}
