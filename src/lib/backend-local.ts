import { auditRange } from "./audit";
import type { Backend, BulkResult, Lookups } from "./backend";
import { commitImport } from "./importer";
import * as S from "./store";

const lookups = (): Lookups => {
  const d = S.getDB();
  return {
    companies: d.companies,
    projects: d.projects,
    categories: d.categories,
    priorities: d.priorities,
    statuses: d.statuses,
    members: d.members,
    settings: d.settings,
  };
};

function bulk(ids: string[], fn: (id: string) => void): BulkResult {
  const out: BulkResult = { done: 0, failed: [] };
  for (const id of ids) {
    try {
      fn(id);
      out.done++;
    } catch (e) {
      out.failed.push({ id, reason: e instanceof Error ? e.message : "Could not change it." });
    }
  }
  return out;
}

/** The in-browser data layer (localStorage). Used until the Supabase schema exists. */
export const localBackend: Backend = {
  mode: "local",
  lookups: async () => lookups(),
  listTasks: async (scope, f, o) => S.queryTasks(scope, f, o),
  getTask: async (scope, code) => S.getTaskByCode(scope, code),
  allViews: async (scope) => S.allViews(scope),
  feed: async (scope, taskId) => S.feedFor(scope, taskId),
  createTask: async (scope, input, opts) => S.createTask(scope, input, opts),
  updateTask: async (scope, id, patch, opts) => S.updateTask(scope, id, patch, opts),
  addProgress: async (scope, id, note) => {
    S.addProgress(scope, id, note);
  },
  reopenTask: async (scope, id) => S.reopenTask(scope, id),
  softDeleteTask: async (scope, id) => S.softDeleteTask(scope, id),
  bulkMoveCategory: async (scope, ids, categoryId) =>
    bulk(ids, (id) => void S.updateTask(scope, id, { category_id: categoryId })),
  bulkDelete: async (scope, ids) => bulk(ids, (id) => S.softDeleteTask(scope, id)),
  listSubtasks: async (scope, taskId) => S.listSubtasks(scope, taskId),
  mySubtasks: async (scope) => S.mySubtasks(scope),
  addSubtask: async (scope, taskId, input) => S.addSubtask(scope, taskId, input),
  updateSubtask: async (scope, id, patch) => S.updateSubtask(scope, id, patch),
  deleteSubtask: async (scope, id) => S.deleteSubtask(scope, id),
  saveLookup: async (scope, table, row) => {
    S.saveLookup(scope, table, row as never);
  },
  deleteLookup: async (scope, table, id) => S.deleteLookup(scope, table, id),
  reorder: async (scope, table, ids) => S.reorder(scope, table, ids),
  saveSettings: async (scope, patch) => S.saveSettings(scope, patch),
  maxTaskNumber: async () =>
    S.getDB().tasks.reduce((a, t) => Math.max(a, S.codeNumber(t.task_code)), 0),
  audit: async (_scope, range = {}) =>
    S.getDB()
      .audit.filter((a) => {
        const { since, before } = auditRange(range);
        return (!since || a.occurred_at >= since) && (!before || a.occurred_at < before);
      })
      .reverse()
      .slice(0, 300)
      .map((a) => ({ ...a, actor_name: S.memberName(a.actor_id) })),
  importContext: async () => S.getDB(),
  importCommit: async (scope, plan, fileName) => commitImport(scope, plan, fileName),
};
