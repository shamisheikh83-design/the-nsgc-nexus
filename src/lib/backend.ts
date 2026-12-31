import type { FeedItem, NewTaskInput, TaskPatch, UpdateOpts } from "./store";
import type { ImportPlan } from "./importer";
import type { DashboardData, DashFilters, Lookups } from "./queries";
import type {
  AuditEntry,
  ImportSummary,
  Scope,
  SortKey,
  Subtask,
  SubtaskRow,
  TaskFilters,
  TaskView,
} from "./types";

export type { Lookups };
export type LookupTable =
  "categories" | "companies" | "projects" | "priorities" | "statuses" | "members";
export type BackendMode = "local" | "supabase";

/**
 * Everything the UI needs from a data source. `backend-local.ts` runs on the browser store;
 * `backend-supabase.ts` talks to the Postgres schema in docs/database/schema.sql. Both enforce
 * the same rules and throw `RuleError` with a message that is safe to show to the user.
 */
export interface BulkResult {
  done: number;
  failed: { id: string; reason: string }[];
}
export interface Backend {
  mode: BackendMode;
  lookups(): Promise<Lookups>;

  listTasks(
    scope: Scope,
    f: TaskFilters,
    o: { sort: SortKey; dir: "asc" | "desc"; page: number; pageSize: number },
  ): Promise<{ rows: TaskView[]; total: number; page: number; pageSize: number }>;
  getTask(scope: Scope, code: string): Promise<TaskView | null>;
  /** One-call aggregate for the dashboard (the Supabase backend runs the `dashboard_data` RPC). Absent = compute from allViews. */
  dashboard?(scope: Scope, f: DashFilters): Promise<DashboardData>;
  /** Every task the user may see; aggregates (dashboard, calendar, reports) are computed from this. */
  allViews(scope: Scope): Promise<TaskView[]>;
  feed(scope: Scope, taskId?: string): Promise<FeedItem[]>;

  createTask(
    scope: Scope,
    input: NewTaskInput,
    opts: { idempotencyKey?: string; allowDueBeforeRaised?: boolean },
  ): Promise<TaskView>;
  updateTask(scope: Scope, id: string, patch: TaskPatch, opts?: UpdateOpts): Promise<TaskView>;
  addProgress(scope: Scope, id: string, note: string): Promise<void>;
  reopenTask(scope: Scope, id: string): Promise<TaskView>;
  softDeleteTask(scope: Scope, id: string): Promise<void>;
  /** Several tasks at once. Tasks that can't be changed are reported, the rest still go through. */
  bulkMoveCategory(scope: Scope, ids: string[], categoryId: string): Promise<BulkResult>;
  bulkDelete(scope: Scope, ids: string[]): Promise<BulkResult>;

  /** Subtasks of a task, and the ones assigned to the signed-in person. */
  listSubtasks(scope: Scope, taskId: string): Promise<Subtask[]>;
  mySubtasks(scope: Scope): Promise<SubtaskRow[]>;
  addSubtask(
    scope: Scope,
    taskId: string,
    input: { title: string; assigned_to_id: string },
  ): Promise<Subtask>;
  updateSubtask(
    scope: Scope,
    id: string,
    patch: { title?: string; assigned_to_id?: string; is_done?: boolean },
  ): Promise<Subtask>;
  deleteSubtask(scope: Scope, id: string): Promise<void>;

  saveLookup(scope: Scope, table: LookupTable, row: Record<string, unknown>): Promise<void>;
  deleteLookup(scope: Scope, table: Exclude<LookupTable, "members">, id: string): Promise<void>;
  reorder(
    scope: Scope,
    table: "categories" | "companies" | "projects" | "statuses",
    ids: string[],
  ): Promise<void>;
  saveSettings(scope: Scope, patch: Record<string, unknown>): Promise<void>;
  /** Highest numeric Task ID in use (the next number can never go below max + 1). */
  maxTaskNumber(): Promise<number>;
  /** the latest 1,000 entries, optionally between two days */
  audit(
    scope: Scope,
    range?: { from?: string | null; to?: string | null },
  ): Promise<(AuditEntry & { actor_name: string })[]>;

  /** Existing tasks + reference data, so an import preview can detect duplicates. */
  importContext(): Promise<import("./store").DB>;
  importCommit(scope: Scope, plan: ImportPlan, fileName: string): Promise<ImportSummary>;
}
