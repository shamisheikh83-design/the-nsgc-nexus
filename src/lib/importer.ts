import * as XLSX from "xlsx";
import { dateInPK, nowISO, parseFlexibleDate, todayPK, fmtDate } from "./dates";
import {
  applyDB,
  cloneDB,
  codeNumber,
  formatCode,
  getDB,
  RuleError,
  syncNextNumber,
  uid,
  type DB,
} from "./store";
import {
  defaultCompanyId,
  type ImportSummary,
  type Scope,
  type Source,
  type SystemKey,
  type Task,
  type TaskUpdate,
} from "./types";

/* ---- Field catalogue ------------------------------------------------ */
export type TaskFieldKey =
  | "task_code"
  | "legacy_s_no"
  | "title"
  | "details"
  | "category"
  | "company"
  | "assignee"
  | "priority"
  | "status"
  | "latest_update"
  | "latest_update_date"
  | "raised_date"
  | "due_date"
  | "closed_on"
  | "next_step"
  | "mjt_job_id";
export const TASK_FIELDS: { key: TaskFieldKey; label: string; aliases: string[] }[] = [
  {
    key: "task_code",
    label: "Task ID",
    aliases: ["task id", "taskid", "id", "task no", "task #", "task code", "ref"],
  },
  {
    key: "legacy_s_no",
    label: "Old S No",
    aliases: ["old s no", "s no", "s.no", "sno", "sr no", "serial", "old sno", "s #"],
  },
  { key: "title", label: "Task", aliases: ["task", "title", "task title", "task name", "subject"] },
  {
    key: "details",
    label: "Details / Action",
    aliases: ["details/action", "details / action", "details", "action", "description", "detail"],
  },
  { key: "category", label: "Category", aliases: ["category", "cat", "department", "type"] },
  { key: "company", label: "Company", aliases: ["company", "entity", "business"] },
  {
    key: "assignee",
    label: "Assigned To",
    aliases: ["assigned to", "assignee", "owner", "responsible", "assigned", "person"],
  },
  { key: "priority", label: "Priority", aliases: ["priority", "prio"] },
  { key: "status", label: "Status", aliases: ["status", "state"] },
  {
    key: "latest_update",
    label: "Latest Update",
    aliases: ["latest update", "last update", "update", "progress", "remarks"],
  },
  {
    key: "latest_update_date",
    label: "Update Date",
    aliases: ["update date", "last update date", "latest update date"],
  },
  {
    key: "raised_date",
    label: "Raised Date",
    aliases: ["raised date", "date raised", "raised on", "raised", "date", "start date", "created"],
  },
  { key: "due_date", label: "Due Date", aliases: ["due date", "due", "deadline", "target date"] },
  {
    key: "closed_on",
    label: "Closed On",
    aliases: ["closed on", "closed date", "date closed", "completed on", "completion date"],
  },
  { key: "next_step", label: "Next Step", aliases: ["next step", "next steps", "next action"] },
  {
    key: "mjt_job_id",
    label: "MJT Job ID",
    aliases: ["mjt job id", "mjt job", "mjt id", "job id", "mjt"],
  },
];
export type HistoryFieldKey = "task_code" | "update_date" | "note";
export const HISTORY_FIELDS: { key: HistoryFieldKey; label: string; aliases: string[] }[] = [
  {
    key: "task_code",
    label: "Task ID",
    aliases: ["task id", "taskid", "id", "task no", "task code", "ref"],
  },
  {
    key: "update_date",
    label: "Update Date",
    aliases: ["update date", "date", "updated on", "on"],
  },
  {
    key: "note",
    label: "Update",
    aliases: [
      "update",
      "note",
      "notes",
      "progress",
      "remarks",
      "update history",
      "comment",
      "latest update",
      "details",
    ],
  },
];

const norm = (s: unknown) =>
  String(s ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

export interface SheetData {
  name: string;
  headers: string[];
  rows: Record<string, unknown>[];
}
export interface Workbook {
  fileName: string;
  sheets: SheetData[];
}

export async function readWorkbook(file: File): Promise<Workbook> {
  const buf = await file.arrayBuffer();
  return parseWorkbook(buf, file.name);
}
export function parseWorkbook(buf: ArrayBuffer | Uint8Array, fileName: string): Workbook {
  const wb = XLSX.read(buf, { type: "array", cellDates: true });
  const sheets: SheetData[] = [];
  for (const name of wb.SheetNames) {
    const ws = wb.Sheets[name];
    if (!ws) continue;
    const aoa = XLSX.utils.sheet_to_json<unknown[]>(ws, {
      header: 1,
      defval: "",
      raw: true,
      blankrows: false,
    });
    // header row = first row with ≥2 non-empty cells among the first 10
    let hi = aoa.findIndex(
      (r, i) => i < 10 && r.filter((c) => String(c).trim() !== "").length >= 2,
    );
    if (hi < 0) hi = 0;
    const raw = (aoa[hi] ?? []) as unknown[];
    const seen = new Set<string>();
    const headers = raw.map((h, i) => {
      let n = String(h ?? "").trim() || `Column ${i + 1}`;
      while (seen.has(n)) n += "_";
      seen.add(n);
      return n;
    });
    const rows = aoa
      .slice(hi + 1)
      .map((r, idx) => {
        const o: Record<string, unknown> = { __row: hi + idx + 2 };
        headers.forEach((h, i) => {
          o[h] = (r as unknown[])[i] ?? "";
        });
        return o;
      })
      .filter((o) => headers.some((h) => String(o[h]).trim() !== ""));
    sheets.push({ name, headers, rows });
  }
  return { fileName, sheets };
}

export function autoMatch<K extends string>(
  headers: string[],
  fields: { key: K; aliases: string[] }[],
): Record<K, string | ""> {
  const out = {} as Record<K, string | "">;
  const used = new Set<string>();
  for (const f of fields) {
    const exact = headers.find((h) => !used.has(h) && f.aliases.includes(norm(h)));
    out[f.key] = exact ?? "";
    if (exact) used.add(exact);
  }
  return out;
}
export function guessSheets(wb: Workbook) {
  const taskSheet =
    wb.sheets.find((s) => /task|ops|exe|master/i.test(s.name) && !/hist|update/i.test(s.name)) ??
    wb.sheets[0];
  const hist = wb.sheets.find((s) => /hist|update|log/i.test(s.name) && s !== taskSheet);
  return { task: taskSheet?.name ?? "", history: hist?.name ?? "" };
}

/* ---- Value mapping -------------------------------------------------- */
export type LookupKind = "category" | "company" | "assignee" | "priority" | "status";
export const NEW = "__new__";
const STATUS_SYN: Record<string, SystemKey> = {
  "not started": "not_started",
  new: "not_started",
  open: "not_started",
  todo: "not_started",
  "to do": "not_started",
  "in progress": "in_progress",
  wip: "in_progress",
  ongoing: "in_progress",
  working: "in_progress",
  started: "in_progress",
  pending: "pending",
  "waiting on others": "waiting",
  waiting: "waiting",
  "waiting for others": "waiting",
  "on hold": "on_hold",
  hold: "on_hold",
  paused: "on_hold",
  completed: "completed",
  complete: "completed",
  done: "completed",
  closed: "completed",
  finished: "completed",
  "shifted to mjt": "shifted_mjt",
  shifted: "shifted_mjt",
  mjt: "shifted_mjt",
  "transferred to mjt": "shifted_mjt",
  cancelled: "cancelled",
  canceled: "cancelled",
  cancel: "cancelled",
  dropped: "cancelled",
};
const PRIO_SYN: Record<string, string> = {
  h: "high",
  m: "medium",
  l: "low",
  med: "medium",
  urgent: "high",
  normal: "medium",
  critical: "high",
};

export function autoMapValue(kind: LookupKind, raw: string, d: DB = getDB()): string {
  const v = norm(raw);
  if (!v) return "";
  const pick = <T extends { id: string }>(list: T[], names: (x: T) => string[]) =>
    list.find((x) => names(x).map(norm).includes(v))?.id ?? "";
  switch (kind) {
    case "category":
      return pick(d.categories, (c) => [c.name, c.name.replace(/&/g, "and")]);
    case "company":
      return pick(d.companies, (c) => [c.name, c.short_code]);
    case "assignee":
      return pick(d.members, (m) => [
        m.full_name,
        m.short_code,
        m.full_name.replace(/^(sir|mr|ms|mrs)\s+/i, ""),
      ]);
    case "priority":
      return (
        pick(d.priorities, (p) => [p.name, PRIO_SYN[v] ? PRIO_SYN[v] : ""]) ||
        (PRIO_SYN[v] ? (d.priorities.find((p) => norm(p.name) === PRIO_SYN[v])?.id ?? "") : "")
      );
    case "status": {
      const direct = pick(d.statuses, (s) => [s.name]);
      if (direct) return direct;
      const key = STATUS_SYN[v];
      return key ? (d.statuses.find((s) => s.system_key === key)?.id ?? "") : "";
    }
  }
}
export function distinctValues(rows: Record<string, unknown>[], header: string): string[] {
  const set = new Map<string, string>();
  for (const r of rows) {
    const raw = String(r[header] ?? "").trim();
    if (raw && !set.has(norm(raw))) set.set(norm(raw), raw);
  }
  return [...set.values()];
}

/* ---- Plan ------------------------------------------------------------ */
export interface PlanTask {
  rowNo: number;
  code: string;
  codeAssigned: boolean;
  task: Omit<
    Task,
    | "id"
    | "created_by"
    | "updated_by"
    | "created_at"
    | "updated_at"
    | "is_deleted"
    | "source"
    | "latest_update"
    | "latest_update_at"
    | "latest_update_by"
  >;
  sheetUpdate?: { note: string; date: string };
  issues: string[];
}
export interface ImportPlan {
  totalRows: number;
  ready: PlanTask[]; // import cleanly
  attention: PlanTask[]; // import, but flagged
  duplicates: { rowNo: number; code: string; title: string; reason: string }[];
  history: { rowNo: number; code: string; date: string; note: string; flagged: boolean }[];
  unmatchedHistory: { rowNo: number; code: string; note: string }[];
  newLookups: Record<LookupKind, string[]>;
}
export interface PlanInput {
  taskRows: Record<string, unknown>[];
  historyRows: Record<string, unknown>[];
  map: Record<TaskFieldKey, string>;
  hmap: Record<HistoryFieldKey, string>;
  values: Record<LookupKind, Record<string, string>>;
  /** the person importing: rows with no assignee go to them */
  me?: string;
}
const PLACEHOLDER = "(not provided in import)";

export function buildPlan(inp: PlanInput, d: DB = getDB()): ImportPlan {
  const today = todayPK();
  const get = (r: Record<string, unknown>, k: TaskFieldKey) =>
    inp.map[k] ? r[inp.map[k]] : undefined;
  const text = (v: unknown) =>
    v === undefined || v === null ? "" : v instanceof Date ? "" : String(v).trim();
  const existingCodes = new Set(d.tasks.map((t) => t.task_code.toLowerCase()));
  const seenInFile = new Set<string>();
  const existingByLegacy = new Set(
    d.tasks
      .filter((t) => t.source === "imported" && t.legacy_s_no)
      .map((t) => t.legacy_s_no!.toLowerCase()),
  );
  const existingByFingerprint = new Set(
    d.tasks.filter((t) => t.source === "imported").map((t) => fp(t.title, t.raised_date)),
  );
  const plan: ImportPlan = {
    totalRows: inp.taskRows.length,
    ready: [],
    attention: [],
    duplicates: [],
    history: [],
    unmatchedHistory: [],
    newLookups: { category: [], company: [], assignee: [], priority: [], status: [] },
  };
  const defaults = {
    company: defaultCompanyId(d.companies),
    assignee: inp.me ?? d.members.find((m) => m.is_active)?.id ?? "",
    category: d.categories.find((c) => c.is_active)?.id ?? "",
    priority: d.priorities.find((p) => p.rank === 2)?.id ?? d.priorities[0]?.id ?? "",
    status: d.statuses.find((s) => s.system_key === "not_started")?.id ?? "",
  };
  const resolve = (kind: LookupKind, raw: string, issues: string[], label: string): string => {
    if (!raw) {
      issues.push(`${label} is blank — default used`);
      return `default:${kind}`;
    }
    const m = inp.values[kind]?.[raw] ?? autoMapValue(kind, raw, d);
    if (m === NEW) {
      if (!plan.newLookups[kind].includes(raw)) plan.newLookups[kind].push(raw);
      return `new:${kind}:${raw}`;
    }
    if (!m) {
      issues.push(`${label} "${raw}" is not mapped — default used`);
      return `default:${kind}`;
    }
    return m;
  };
  const dateOf = (v: unknown, label: string, issues: string[]) => {
    if (v === undefined || v === null || String(v).trim() === "") return null;
    const p = parseFlexibleDate(v);
    if (!p) issues.push(`${label} "${String(v)}" could not be read as a date`);
    return p;
  };

  for (const r of inp.taskRows) {
    const rowNo = Number(r.__row ?? 0);
    const issues: string[] = [];
    const code = text(get(r, "task_code"));
    const legacy = text(get(r, "legacy_s_no"));
    let title = text(get(r, "title"));
    let details = text(get(r, "details"));
    const raisedParsed = dateOf(get(r, "raised_date"), "Raised date", issues);
    const raised = raisedParsed ?? today;
    if (!raisedParsed) issues.push("Raised date missing — today used");
    // duplicate checks
    if (code) {
      const k = code.toLowerCase();
      if (existingCodes.has(k)) {
        plan.duplicates.push({
          rowNo,
          code,
          title,
          reason: "Task ID already exists in the database",
        });
        continue;
      }
      if (seenInFile.has(k)) {
        plan.duplicates.push({ rowNo, code, title, reason: "Task ID repeated in the file" });
        continue;
      }
      seenInFile.add(k);
    } else {
      const fpk = fp(title, raised);
      if (
        (legacy && existingByLegacy.has(legacy.toLowerCase())) ||
        existingByFingerprint.has(fpk) ||
        seenInFile.has("fp:" + fpk)
      ) {
        plan.duplicates.push({
          rowNo,
          code: "",
          title,
          reason: "Same row already imported (no Task ID in file)",
        });
        continue;
      }
      seenInFile.add("fp:" + fpk);
      issues.push(`Task ID missing — a new code will be assigned (file row ${rowNo})`);
    }
    if (!title) {
      title = details ? details.slice(0, 80) : PLACEHOLDER;
      issues.push("Task title blank");
    }
    if (!details) {
      details = title === PLACEHOLDER ? PLACEHOLDER : title;
      issues.push("Details blank — copied from title");
    }

    const cat = resolve("category", text(get(r, "category")), issues, "Category");
    const co = resolve("company", text(get(r, "company")), issues, "Company");
    const who = resolve("assignee", text(get(r, "assignee")), issues, "Assigned To");
    const pri = resolve("priority", text(get(r, "priority")), issues, "Priority");
    const stt = resolve("status", text(get(r, "status")), issues, "Status");
    const due = dateOf(get(r, "due_date"), "Due date", issues);
    let closedOn = dateOf(get(r, "closed_on"), "Closed on", issues);
    if (due && due < raised) issues.push("Due date is before the raised date");
    const upd = text(get(r, "latest_update"));
    const updDateRaw = dateOf(get(r, "latest_update_date"), "Update date", issues);
    const statusIsClosed = isClosedRef(stt, d, inp);
    if (statusIsClosed && !closedOn) {
      closedOn = updDateRaw ?? raised;
      issues.push(`Closed On missing — ${fmtDate(closedOn)} used`);
    }
    if (statusIsClosed && closedOn && closedOn < raised) {
      closedOn = raised;
      issues.push("Closed On was before raised date — raised date used");
    }
    if (!statusIsClosed && closedOn) {
      issues.push("Closed On ignored (status is open)");
      closedOn = null;
    }

    const pt: PlanTask = {
      rowNo,
      code,
      codeAssigned: !code,
      task: {
        task_code: code,
        legacy_s_no: legacy || null,
        project_id: null,
        title,
        details,
        category_id: cat,
        company_id: co,
        assigned_to_id: who,
        priority_id: pri,
        status_id: stt,
        raised_date: raised,
        due_date: due,
        closed_on: closedOn,
        next_step: text(get(r, "next_step")) || null,
        mjt_job_id: text(get(r, "mjt_job_id")) || null,
      },
      sheetUpdate: upd ? { note: upd, date: updDateRaw ?? raised } : undefined,
      issues,
    };
    (issues.length ? plan.attention : plan.ready).push(pt);
  }

  // history
  const known = new Map<string, true>();
  for (const t of [...plan.ready, ...plan.attention])
    if (t.code) known.set(t.code.toLowerCase(), true);
  for (const t of d.tasks) known.set(t.task_code.toLowerCase(), true);
  const raisedOf = new Map<string, string>();
  for (const t of [...plan.ready, ...plan.attention])
    if (t.code) raisedOf.set(t.code.toLowerCase(), t.task.raised_date);
  for (const t of d.tasks) raisedOf.set(t.task_code.toLowerCase(), t.raised_date);
  for (const r of inp.historyRows) {
    const rowNo = Number(r.__row ?? 0);
    const code = String(r[inp.hmap.task_code] ?? "").trim();
    const note = String(r[inp.hmap.note] ?? "").trim();
    if (!note) continue;
    if (!code || !known.has(code.toLowerCase())) {
      plan.unmatchedHistory.push({ rowNo, code, note });
      continue;
    }
    const date = parseFlexibleDate(r[inp.hmap.update_date]);
    plan.history.push({
      rowNo,
      code,
      note,
      date: date ?? raisedOf.get(code.toLowerCase()) ?? today,
      flagged: !date,
    });
  }
  return plan;
}
const fp = (title: string, raised: string) =>
  `${title.toLowerCase().replace(/\s+/g, " ").trim()}|${raised}`;
function isClosedRef(ref: string, d: DB, inp: PlanInput): boolean {
  if (ref.startsWith("default:")) return false;
  if (ref.startsWith("new:status:")) return false;
  return !!d.statuses.find((s) => s.id === ref)?.is_closed;
}

/* ---- Commit (single all-or-nothing transaction) ------------------------- */
export function commitImport(scope: Scope, plan: ImportPlan, fileName: string): ImportSummary {
  if (scope.role !== "admin") throw new RuleError("Only an admin can import data.");
  const d = cloneDB();
  const now = nowISO();
  const mk = {
    category: new Map<string, string>(),
    company: new Map<string, string>(),
    assignee: new Map<string, string>(),
    priority: new Map<string, string>(),
    status: new Map<string, string>(),
  };
  const ensure = (ref: string): string => {
    if (ref.startsWith("default:")) {
      const kind = ref.slice(8);
      switch (kind) {
        case "company":
          return defaultCompanyId(d.companies);
        case "assignee":
          return scope.memberId;
        case "category":
          return d.categories.find((c) => c.is_active)!.id;
        case "priority":
          return (d.priorities.find((p) => p.rank === 2) ?? d.priorities[0]!).id;
        default:
          return d.statuses.find((s) => s.system_key === "not_started")!.id;
      }
    }
    if (ref.startsWith("new:")) {
      const [, kind, ...rest] = ref.split(":");
      const name = rest.join(":");
      const store = mk[kind as LookupKind];
      const have = store.get(name);
      if (have) return have;
      const id = uid();
      if (kind === "category")
        d.categories.push({
          id,
          name,
          icon: "Briefcase",
          color: "#8792a2",
          is_active: true,
          sort_order: d.categories.length + 1,
        });
      if (kind === "company")
        d.companies.push({
          id,
          name,
          short_code: name.slice(0, 3).toUpperCase(),
          is_default: false,
          is_active: true,
          sort_order: d.companies.length + 1,
        });
      if (kind === "assignee")
        d.members.push({
          id,
          full_name: name,
          short_code:
            name
              .replace(/[^A-Za-z]/g, "")
              .slice(0, 3)
              .toUpperCase() || "NEW",
          email: null,
          user_id: null,
          role: "user",
          access: "member",
          responsible_to_id: null,
          is_active: true,
        });
      if (kind === "priority")
        d.priorities.push({
          id,
          name,
          rank: d.priorities.length + 1,
          color: "#8792a2",
          is_active: true,
        });
      if (kind === "status")
        d.statuses.push({
          id,
          name,
          is_closed: false,
          color: "#8792a2",
          sort_order: d.statuses.length + 1,
          is_active: true,
          system_key: null,
        });
      store.set(name, id);
      return id;
    }
    return ref;
  };
  const created = new Map<string, Task>();
  const prefix = d.settings.task_code_prefix;
  let counter = Math.max(
    d.settings.next_task_number,
    d.tasks.reduce((a, t) => Math.max(a, codeNumber(t.task_code)), 0) + 1,
  );
  const all = [...plan.ready, ...plan.attention].sort((a, b) => a.rowNo - b.rowNo);
  for (const p of all) {
    let code = p.code;
    if (!code) {
      do {
        code = formatCode(prefix, counter++);
      } while (d.tasks.some((t) => t.task_code === code));
    }
    const t: Task = {
      ...p.task,
      id: uid(),
      task_code: code,
      category_id: ensure(p.task.category_id),
      company_id: ensure(p.task.company_id),
      assigned_to_id: ensure(p.task.assigned_to_id),
      priority_id: ensure(p.task.priority_id),
      status_id: ensure(p.task.status_id),
      latest_update: null,
      latest_update_at: null,
      latest_update_by: null,
      created_by: scope.memberId,
      updated_by: scope.memberId,
      created_at: `${p.task.raised_date}T07:00:00.000Z`,
      updated_at: now,
      is_deleted: false,
      source: "imported",
    };
    d.tasks.push(t);
    created.set(code.toLowerCase(), t);
    d.activity.push({
      id: uid(),
      task_id: t.id,
      task_code: t.task_code,
      task_title: t.title,
      event_type: "imported",
      field_name: null,
      old_value: null,
      new_value: null,
      description: `Imported from ${fileName} (row ${p.rowNo})`,
      occurred_at: now,
      actor_id: scope.memberId,
      source: "imported",
    });
  }
  // history + latest update
  const seenUpd = new Set(
    d.updates.map((u) => `${u.task_id}|${u.update_date.slice(0, 10)}|${u.note}`),
  );
  let histOk = 0;
  const addUpd = (t: Task, note: string, date: string) => {
    const key = `${t.id}|${date}|${note}`;
    if (seenUpd.has(key)) return false;
    seenUpd.add(key);
    const at = `${date}T07:00:00.000Z`;
    const u: TaskUpdate = {
      id: uid(),
      task_id: t.id,
      note,
      update_date: at,
      created_by: scope.memberId,
      source: "imported" as Source,
      created_at: now,
    };
    d.updates.push(u);
    return u;
  };
  for (const h of plan.history) {
    const t =
      created.get(h.code.toLowerCase()) ??
      d.tasks.find((x) => x.task_code.toLowerCase() === h.code.toLowerCase());
    if (!t) continue;
    if (addUpd(t, h.note, h.date)) histOk++;
  }
  for (const p of all) {
    const t =
      created.get((p.code || "").toLowerCase()) ??
      d.tasks.find(
        (x) =>
          x.legacy_s_no === p.task.legacy_s_no &&
          x.source === "imported" &&
          !p.code &&
          x.created_at === `${p.task.raised_date}T07:00:00.000Z` &&
          x.title === p.task.title,
      );
    if (!t) continue;
    if (p.sheetUpdate) addUpd(t, p.sheetUpdate.note, p.sheetUpdate.date);
    const mine = d.updates
      .filter((u) => u.task_id === t.id)
      .sort((a, b) => (a.update_date < b.update_date ? 1 : -1));
    if (mine[0]) {
      t.latest_update = mine[0].note;
      t.latest_update_at = mine[0].update_date;
      t.latest_update_by = mine[0].created_by;
    }
  }
  syncNextNumber(d);
  d.settings.next_task_number = Math.max(d.settings.next_task_number, counter);
  const summary = buildSummary(plan, histOk);
  d.batches.push({
    id: uid(),
    file_name: fileName,
    imported_by: scope.memberId,
    imported_at: now,
    summary,
  });
  d.audit.push({
    id: uid(),
    entity: "import",
    entity_id: null,
    action: "import",
    old_value: null,
    new_value: {
      fileName,
      ...{ imported: summary.imported, duplicates: summary.duplicatesSkipped },
    },
    actor_id: scope.memberId,
    occurred_at: now,
  });
  applyDB(d);
  return summary;
}

/** Result screen + downloadable lists, shared by every backend. */
export function buildSummary(plan: ImportPlan, histOk: number): ImportSummary {
  const all = [...plan.ready, ...plan.attention].sort((a, b) => a.rowNo - b.rowNo);
  const lists = {
    Imported: all.map((p) => ({
      Row: p.rowNo,
      "Task ID": p.code || "(assigned)",
      Task: p.task.title,
      Flags: p.issues.join("; "),
    })),
    "Duplicates skipped": plan.duplicates.map((x) => ({
      Row: x.rowNo,
      "Task ID": x.code,
      Task: x.title,
      Reason: x.reason,
    })),
    "Needs attention": plan.attention.map((p) => ({
      Row: p.rowNo,
      "Task ID": p.code || "(assigned)",
      Task: p.task.title,
      Issues: p.issues.join("; "),
    })),
    "Unmatched history": plan.unmatchedHistory.map((x) => ({
      Row: x.rowNo,
      "Task ID": x.code,
      Update: x.note,
    })),
  };
  return {
    totalRows: plan.totalRows,
    imported: all.length,
    duplicatesSkipped: plan.duplicates.length,
    needsAttention: plan.attention.length,
    historyImported: histOk,
    historyUnmatched: plan.unmatchedHistory.length,
    lists,
  };
}

export function listToXlsx(name: string, rows: Record<string, unknown>[]) {
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(
    wb,
    XLSX.utils.json_to_sheet(rows.length ? rows : [{ Note: "No rows" }]),
    name.slice(0, 31),
  );
  XLSX.writeFile(wb, `nexus-${name.replace(/[^\w-]+/g, "_")}.xlsx`);
}
void dateInPK;
