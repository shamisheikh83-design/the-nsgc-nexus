/**
 * Two separate role systems:
 *  - App Control role (`AccessRole`): what someone may do in the app: Super User, Admin, Member or Guest.
 *  - Functional role (`MemberRole`): the job someone does: CEO, COO, Managing Director, Director, Manager, ... It decides what a
 *    Member can do (managers-and-above see every task and can create and assign; interns and users work on their own).
 * `effectiveTier` combines the two into the `Role` tier that the screens and the database rules use.
 */
export type AccessRole = "super_user" | "admin" | "member" | "guest";
export const ACCESS_ROLES: { value: AccessRole; label: string; hint: string }[] = [
  {
    value: "super_user",
    label: "Super User",
    hint: "Everything, and the only one who can appoint Admins and Super Users",
  },
  {
    value: "admin",
    label: "Admin",
    hint: "Settings, import, delete and team members; works at the top permission level",
  },
  {
    value: "member",
    label: "Member",
    hint: "Works within their functional role (CEO, Director, Manager, ... or Intern)",
  },
  {
    value: "guest",
    label: "Guest",
    hint: "Read-only: sees only tasks assigned to them and cannot change anything",
  },
];
export const accessLabel = (a: AccessRole | string | undefined) =>
  ACCESS_ROLES.find((x) => x.value === a)?.label ?? "Member";

/** Permission tier. The app and the database decide what someone may do from this. */
export type Role = "admin" | "manager" | "user" | "guest";
/** The job role chosen for a team member. Each maps to a permission tier for Members (see `roleTier`). */
export type MemberRole =
  | "ceo"
  | "coo"
  | "managing_director"
  | "director"
  | "manager"
  | "executive"
  | "assistant_manager"
  | "intern"
  | "user";
export const MEMBER_ROLES: { value: MemberRole; label: string; tier: Role; hint: string }[] = [
  {
    value: "ceo",
    label: "CEO",
    tier: "manager",
    hint: "Sees all tasks; creates, assigns and updates",
  },
  {
    value: "coo",
    label: "COO",
    tier: "manager",
    hint: "Sees all tasks; creates, assigns and updates",
  },
  {
    value: "managing_director",
    label: "Managing Director",
    tier: "manager",
    hint: "Sees all tasks; creates, assigns and updates",
  },
  {
    value: "director",
    label: "Director",
    tier: "manager",
    hint: "Sees all tasks; creates, assigns and updates",
  },
  {
    value: "manager",
    label: "Manager",
    tier: "manager",
    hint: "Sees all tasks; creates, assigns and updates",
  },
  {
    value: "executive",
    label: "Executive",
    tier: "manager",
    hint: "Sees all tasks; creates, assigns and updates",
  },
  {
    value: "assistant_manager",
    label: "Assistant Manager",
    tier: "manager",
    hint: "Sees all tasks; creates, assigns and updates",
  },
  {
    value: "intern",
    label: "Intern",
    tier: "user",
    hint: "Own tasks only; updates progress and status",
  },
  {
    value: "user",
    label: "User",
    tier: "user",
    hint: "Own tasks only; updates progress and status",
  },
];
export const roleLabel = (r: MemberRole | string) =>
  MEMBER_ROLES.find((x) => x.value === r)?.label ?? String(r);
export const roleTier = (r: MemberRole | string): Role =>
  MEMBER_ROLES.find((x) => x.value === r)?.tier ?? "user";
/** The permission tier someone works at, from their App Control role and functional role. Mirrors `public.my_tier()`. */
export const effectiveTier = (
  access: AccessRole | string | undefined,
  role: MemberRole | string,
): Role =>
  access === "super_user" || access === "admin"
    ? "admin"
    : access === "guest"
      ? "guest"
      : roleTier(role);
export type Flag = "Closed" | "Set Due Date" | "Overdue" | "Due This Week" | "On Track";
export type BandKey = "0-7" | "8-30" | "31-60" | "61-90" | "90+";
export type Source = "app" | "imported" | "voice";

export const FLAGS: Flag[] = ["Overdue", "Due This Week", "On Track", "Set Due Date", "Closed"];
export const BANDS: { key: BandKey; label: string }[] = [
  { key: "0-7", label: "0–7" },
  { key: "8-30", label: "8–30" },
  { key: "31-60", label: "31–60" },
  { key: "61-90", label: "61–90" },
  { key: "90+", label: "90+" },
];

export interface Company {
  id: string;
  name: string;
  short_code: string;
  /** exactly one company is the default for new tasks and imports */
  is_default: boolean;
  is_active: boolean;
  sort_order: number;
}
/** A project belongs to one company and can be assigned to a team member (the project lead). */
export interface Project {
  id: string;
  name: string;
  company_id: string;
  assigned_to_id: string | null;
  is_active: boolean;
  sort_order: number;
}
/** A piece of a task, with its own assignee. Any number per task. */
export interface Subtask {
  id: string;
  task_id: string;
  title: string;
  assigned_to_id: string;
  is_done: boolean;
  done_at: string | null;
  done_by: string | null;
  created_by: string | null;
  created_at: string;
  sort_order: number;
}
/** A subtask with the task it belongs to (for "My Projects / Tasks"). */
export interface SubtaskRow extends Subtask {
  task_code: string;
  task_title: string;
  task_closed: boolean;
}
export interface Category {
  id: string;
  name: string;
  icon: string;
  color: string;
  is_active: boolean;
  sort_order: number;
}
export interface Priority {
  id: string;
  name: string;
  rank: number;
  color: string;
  is_active: boolean;
}
export type SystemKey =
  | "not_started"
  | "in_progress"
  | "pending"
  | "waiting"
  | "on_hold"
  | "completed"
  | "shifted_mjt"
  | "cancelled";
export interface Status {
  id: string;
  name: string;
  is_closed: boolean;
  color: string;
  sort_order: number;
  is_active: boolean;
  system_key: SystemKey | null;
}
export interface Member {
  id: string;
  full_name: string;
  short_code: string;
  email: string | null;
  user_id: string | null;
  role: MemberRole;
  /** App Control role */
  access: AccessRole;
  /** who this person is responsible to (another team member) */
  responsible_to_id: string | null;
  is_active: boolean;
}

export interface Task {
  id: string;
  task_code: string;
  legacy_s_no: string | null;
  title: string;
  details: string;
  category_id: string;
  company_id: string;
  /** optional: the project this task belongs to (its company is the task's company) */
  project_id: string | null;
  assigned_to_id: string;
  priority_id: string;
  status_id: string;
  raised_date: string;
  due_date: string | null;
  closed_on: string | null;
  latest_update: string | null;
  latest_update_at: string | null;
  latest_update_by: string | null;
  next_step: string | null;
  mjt_job_id: string | null;
  created_by: string;
  updated_by: string;
  created_at: string;
  updated_at: string;
  is_deleted: boolean;
  source: Source;
}
export interface TaskUpdate {
  id: string;
  task_id: string;
  note: string;
  update_date: string;
  created_by: string | null;
  source: Source;
  created_at: string;
}
export type EventType =
  | "created"
  | "field_changed"
  | "status_changed"
  | "closed"
  | "reopened"
  | "progress_added"
  | "deleted"
  | "imported";
export interface ActivityEntry {
  id: string;
  task_id: string;
  task_code: string;
  task_title: string;
  event_type: EventType;
  field_name: string | null;
  old_value: string | null;
  new_value: string | null;
  description: string;
  occurred_at: string;
  actor_id: string | null;
  source: Source;
}
export interface AuditEntry {
  id: string;
  entity: string;
  entity_id: string | null;
  action: string;
  old_value: unknown;
  new_value: unknown;
  actor_id: string | null;
  occurred_at: string;
}
export interface Settings {
  task_code_prefix: string;
  next_task_number: number;
  due_soon_days: number;
  stale_update_days: number;
  long_pending_days: number;
}
export interface ImportBatch {
  id: string;
  file_name: string;
  imported_by: string | null;
  imported_at: string;
  summary: ImportSummary;
}
export interface ImportSummary {
  totalRows: number;
  imported: number;
  duplicatesSkipped: number;
  needsAttention: number;
  historyImported: number;
  historyUnmatched: number;
  lists: Record<string, Record<string, unknown>[]>;
}

/** tasks_v: a task plus every derived/denormalised field. Never stored. */
export interface TaskView extends Task {
  state: "Open" | "Closed";
  days_open: number;
  flag: Flag;
  ageing_band: BandKey | null;
  responsible_to_id: string | null;
  responsible_to_name: string | null;
  is_stale: boolean;
  is_long_pending: boolean;
  sort_rank: 1 | 2 | 3 | 4 | 5;
  category_name: string;
  category_icon: string;
  category_color: string;
  company_name: string;
  project_name: string | null;
  subtask_total: number;
  subtask_done: number;
  assignee_name: string;
  assignee_code: string;
  priority_name: string;
  priority_rank: number;
  priority_color: string;
  status_name: string;
  status_color: string;
  status_key: SystemKey | null;
  status_closed: boolean;
  latest_update_author: string | null;
}

export interface TaskFilters {
  q?: string;
  state?: "open" | "closed" | "all";
  statusIds?: string[];
  categoryId?: string;
  companyId?: string;
  projectId?: string;
  assigneeId?: string;
  priorityId?: string;
  flag?: Flag;
  /** team member the assignee is responsible to, or "none" */
  responsibleToId?: string;
  band?: BandKey;
  stale?: boolean;
  longPending?: boolean;
  dueFrom?: string;
  dueTo?: string;
  raisedFrom?: string;
  raisedTo?: string;
  closedFrom?: string;
  closedTo?: string;
  closedWithinDays?: number;
}
export type SortKey =
  | "default"
  | "code"
  | "title"
  | "category"
  | "company"
  | "assignee"
  | "priority"
  | "status"
  | "due"
  | "days"
  | "latest"
  | "raised";

export interface Scope {
  /** permission tier (from App Control role + functional role) */
  role: Role;
  /** App Control role */
  access: AccessRole;
  memberId: string;
}
export const canCreateTasks = (s: Scope | null | undefined) =>
  !!s && (s.role === "admin" || s.role === "manager");
/** Sees every task (not just their own). */
export const seesAllTasks = canCreateTasks;
export const isAdminTier = (s: Scope | null | undefined) => !!s && s.role === "admin";

/** The company new tasks start with: the one marked default, else the first active one. */
export const defaultCompanyId = (companies: Pick<Company, "id" | "is_default" | "is_active">[]) =>
  (companies.find((c) => c.is_default && c.is_active) ?? companies.find((c) => c.is_active))?.id ??
  "";
