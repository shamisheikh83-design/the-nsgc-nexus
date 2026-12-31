import * as XLSX from "xlsx";
import { beforeEach, describe, expect, it } from "vitest";
import { addDays, parseFlexibleDate, setClock, todayPK } from "./dates";
import {
  buildPlan,
  commitImport,
  autoMatch,
  TASK_FIELDS,
  HISTORY_FIELDS,
  parseWorkbook,
  type PlanInput,
} from "./importer";
import { dashboard, localCtx } from "./queries";
import {
  addProgress,
  createTask,
  feedFor,
  getDB,
  getTaskByCode,
  queryTasks,
  reopenTask,
  resetDB,
  RuleError,
  addSubtask,
  listSubtasks,
  mySubtasks,
  updateSubtask,
  deleteLookup,
  saveLookup,
  statusByKey,
  updateTask,
  type NewTaskInput,
} from "./store";
import { defaultCompanyId, type Scope } from "./types";

let admin: Scope;
let base: NewTaskInput;
const mk = (over: Partial<NewTaskInput> = {}) => createTask(admin, { ...base, ...over });

beforeEach(() => {
  setClock(() => new Date("2026-12-13T08:00:00Z"));
  const d = resetDB();
  admin = { role: "admin", access: "super_user", memberId: d.members[0]!.id };
  base = {
    title: "Renew licence",
    details: "Renew the trade licence",
    category_id: d.categories[0]!.id,
    company_id: d.companies[0]!.id,
    assigned_to_id: d.members[0]!.id,
    priority_id: d.priorities[1]!.id,
    status_id: statusByKey("not_started").id,
  };
});

describe("task creation", () => {
  it("assigns sequential codes, raised today, Set Due Date flag", () => {
    const a = mk();
    const b = mk({ title: "Second" });
    expect(a.task_code).toBe("T-001");
    expect(b.task_code).toBe("T-002");
    expect(a.raised_date).toBe("2026-12-13");
    expect(a.flag).toBe("Set Due Date");
    expect(a.days_open).toBe(0);
    expect(dashboard(localCtx(admin), {}).kpis.open).toBe(2);
  });
  it("is idempotent for a double submit", () => {
    mk({});
    const k = "key-1";
    const one = createTask(admin, base, { idempotencyKey: k });
    const two = createTask(admin, base, { idempotencyKey: k });
    expect(two.id).toBe(one.id);
    expect(getDB().tasks).toHaveLength(2);
  });
  it("rolls over to four digits", () => {
    getDB().settings.next_task_number = 999;
    expect(mk().task_code).toBe("T-999");
    expect(mk().task_code).toBe("T-1000");
  });
  it("blocks users from creating", () => {
    const d = getDB();
    expect(() =>
      createTask({ role: "user", access: "member", memberId: d.members[0]!.id }, base),
    ).toThrow(RuleError);
  });
});

describe("flags (today = 13-Dec-2026)", () => {
  const flag = (due: string | null) => mk({ due_date: due }).flag;
  it("matches the spec", () => {
    const t = todayPK();
    expect(
      updateTask(
        admin,
        mk({ due_date: t }).id,
        { due_date: addDays(t, -1) },
        { allowDueBeforeRaised: true },
      ).flag,
    ).toBe("Overdue");
    expect(flag(t)).toBe("Due This Week");
    expect(flag(addDays(t, 7))).toBe("Due This Week");
    expect(flag(addDays(t, 8))).toBe("On Track");
    expect(flag(null)).toBe("Set Due Date");
  });
  it("closed wins; days open never negative", () => {
    const t = mk({ raised_date: addDays(todayPK(), 5) });
    expect(t.days_open).toBe(0);
    const done = updateTask(admin, mk().id, { status_id: statusByKey("completed").id });
    expect(done.flag).toBe("Closed");
  });
});

describe("status logic and history", () => {
  it("records three field changes with old → new", () => {
    const t = mk({ due_date: "2026-12-20" });
    const d = getDB();
    updateTask(admin, t.id, {
      title: "New title",
      assigned_to_id: d.members[1]!.id,
      due_date: "2026-12-25",
    });
    const ev = feedFor(admin, t.id).filter((e) => e.event_type === "field_changed");
    expect(ev.map((e) => e.field_name).sort()).toEqual(["Assigned To", "Due Date", "Title"]);
    expect(ev.find((e) => e.field_name === "Title")).toMatchObject({
      old_value: "Renew licence",
      new_value: "New title",
    });
    expect(ev.find((e) => e.field_name === "Due Date")).toMatchObject({
      old_value: "20-Dec-2026",
      new_value: "25-Dec-2026",
    });
  });
  it("keeps every progress update", () => {
    const t = mk();
    addProgress(admin, t.id, "First");
    addProgress(admin, t.id, "Second");
    const v = getTaskByCode(admin, t.task_code)!;
    expect(v.latest_update).toBe("Second");
    const notes = feedFor(admin, t.id)
      .filter((e) => e.kind === "update")
      .map((e) => e.note);
    expect(notes).toEqual(expect.arrayContaining(["First", "Second"]));
  });
  it("closing sets closed_on, stops ageing, counts in last 30 days; reopen clears it", () => {
    const t = mk({ raised_date: "2026-12-01" });
    const closed = updateTask(admin, t.id, { status_id: statusByKey("completed").id });
    expect(closed.closed_on).toBe("2026-12-13");
    expect(closed.state).toBe("Closed");
    setClock(() => new Date("2026-12-20T08:00:00Z"));
    expect(getTaskByCode(admin, t.task_code)!.days_open).toBe(12);
    expect(dashboard(localCtx(admin), {}).kpis.closed30).toBe(1);
    const re = reopenTask(admin, t.id);
    expect(re.closed_on).toBeNull();
    expect(re.state).toBe("Open");
    expect(re.days_open).toBe(19);
    const types = feedFor(admin, t.id).map((e) => e.event_type);
    expect(types).toEqual(expect.arrayContaining(["closed", "reopened"]));
    expect(feedFor(admin, t.id).find((e) => e.event_type === "reopened")!.old_value).toBe(
      "13-Dec-2026",
    );
  });
  it("requires an MJT job id and a cancel reason", () => {
    const t = mk();
    expect(() => updateTask(admin, t.id, { status_id: statusByKey("shifted_mjt").id })).toThrow(
      /MJT Job ID/,
    );
    expect(
      updateTask(admin, t.id, { status_id: statusByKey("shifted_mjt").id, mjt_job_id: "J-9" })
        .state,
    ).toBe("Closed");
    const u = mk();
    expect(() => updateTask(admin, u.id, { status_id: statusByKey("cancelled").id })).toThrow(
      /reason/,
    );
    updateTask(
      admin,
      u.id,
      { status_id: statusByKey("cancelled").id },
      { reason: "No longer needed" },
    );
    expect(getTaskByCode(admin, u.task_code)!.latest_update).toContain("No longer needed");
  });
});

describe("roles", () => {
  it("a member sees every task, changes only their own, and cannot reassign", () => {
    const d = getDB();
    const mine = mk({ assigned_to_id: d.members[0]!.id });
    const theirs = mk({ assigned_to_id: d.members[1]!.id });
    const user: Scope = { role: "user", access: "member", memberId: d.members[0]!.id };
    expect(queryTasks(user, {}).total).toBe(2);
    expect(() => updateTask(user, theirs.id, { next_step: "x" })).toThrow(/assigned/);
    expect(() => addProgress(user, theirs.id, "x")).toThrow(/working on/);
    expect(() => updateTask(user, mine.id, { assigned_to_id: d.members[1]!.id })).toThrow();
    expect(
      updateTask(user, mine.id, { status_id: statusByKey("in_progress").id }).status_name,
    ).toBe("In Progress");
  });
});

describe("search", () => {
  it("finds by code, title, MJT id and old S No", () => {
    const t = mk({ title: "Zebra audit", mjt_job_id: "MJT-777", legacy_s_no: "S-42" });
    for (const q of [t.task_code, "zebra", "MJT-777", "S-42"])
      expect(queryTasks(admin, { q }).total).toBe(1);
  });
});

describe("list ↔ dashboard parity", () => {
  it("kpi counts equal the filtered list totals", () => {
    const d = getDB();
    mk({ due_date: "2026-12-14" });
    mk({ assigned_to_id: d.members[1]!.id });
    mk({ due_date: "2026-12-30" });
    const k = dashboard(localCtx(admin), {}).kpis;
    expect(queryTasks(admin, { state: "open" }).total).toBe(k.open);
    expect(queryTasks(admin, { state: "open", assigneeId: admin.memberId }).total).toBe(k.mine);
    expect(queryTasks(admin, { state: "open", flag: "Set Due Date" }).total).toBe(k.noDue);
  });
});

describe("import", () => {
  function book() {
    const ws = XLSX.utils.aoa_to_sheet([
      [
        "Task ID",
        "Old S No",
        "Task",
        "Details/Action",
        "Category",
        "Company",
        "Assigned To",
        "Priority",
        "Status",
        "Latest Update",
        "Raised Date",
        "Due Date",
        "Closed On",
      ],
      [
        "T-010",
        1,
        "Pay rent",
        "Pay office rent",
        "Finance & Bills",
        "Default Company",
        "EHT",
        "H",
        "Done",
        "Paid",
        "05/11/2026",
        "10/11/2026",
        "",
      ],
      ["T-011", 2, "Fix wifi", "Router", "IT & Systems", "", "SM", "", "WIP", "", 46000, "", ""],
      [
        "",
        3,
        "No id row",
        "Something",
        "Reminders",
        "",
        "Ehtisham",
        "Low",
        "Pending",
        "",
        "01-Dec-26",
        "",
        "",
      ],
      ["T-010", 4, "Dup", "dup", "", "", "", "", "", "", "", "", ""],
    ]);
    const hs = XLSX.utils.aoa_to_sheet([
      ["Task ID", "Update Date", "Update"],
      ["T-010", "09/11/2026", "Cheque sent"],
      ["T-999", "09/11/2026", "Orphan"],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Tasks");
    XLSX.utils.book_append_sheet(wb, hs, "Update History");
    return parseWorkbook(
      XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer,
      "ops.xlsm",
    );
  }
  function plan() {
    const w = book();
    const t = w.sheets[0]!;
    const h = w.sheets[1]!;
    const inp: PlanInput = {
      taskRows: t.rows,
      historyRows: h.rows,
      map: autoMatch(t.headers, TASK_FIELDS) as PlanInput["map"],
      hmap: autoMatch(h.headers, HISTORY_FIELDS) as PlanInput["hmap"],
      values: { category: {}, company: {}, assignee: {}, priority: {}, status: {} },
    };
    return buildPlan(inp);
  }
  it("parses day-first dates and Excel serials", () => {
    expect(parseFlexibleDate("05/11/2026")).toBe("2026-11-05");
    expect(parseFlexibleDate("01-Dec-26")).toBe("2026-12-01");
    expect(parseFlexibleDate(46000)).toBe("2025-12-09");
  });
  it("imports once, then creates no duplicates the second time", () => {
    const p1 = plan();
    expect(p1.duplicates).toHaveLength(1);
    const s1 = commitImport(admin, p1, "ops.xlsm");
    expect(s1.imported).toBe(3);
    expect(s1.historyImported).toBe(1);
    expect(s1.historyUnmatched).toBe(1);
    expect(s1.totalRows).toBe(s1.imported + s1.duplicatesSkipped);
    const t10 = getTaskByCode(admin, "T-010")!;
    expect(t10.state).toBe("Closed");
    expect(t10.closed_on).toBe("2026-11-05");
    expect(t10.source).toBe("imported");
    expect(t10.latest_update).toBe("Cheque sent"); // history row (09-Nov) is newer than the undated sheet update
    const before = getDB().tasks.length;
    const s2 = commitImport(admin, plan(), "ops.xlsm");
    expect(s2.imported).toBe(0);
    expect(getDB().tasks).toHaveLength(before);
    expect(getDB().settings.next_task_number).toBeGreaterThan(before);
    expect(mk().task_code).not.toBe("T-010");
  });
});

describe("App Control roles in the local store", () => {
  const scopeFor = (id: string, access: Scope["access"], role: Scope["role"]): Scope => ({
    role,
    access,
    memberId: id,
  });
  it("a Member sees all and changes their own; a Guest is read-only; the role gives no rights", () => {
    const d = getDB();
    const eht = d.members[0]!;
    const intern = saveLookup(admin, "members", {
      full_name: "Iris Intern",
      short_code: "II",
      role: "intern",
      access: "member",
      user_id: "u-intern",
    } as never) as unknown as { id: string };
    const guest = saveLookup(admin, "members", {
      full_name: "Gus Guest",
      short_code: "GG",
      role: "director",
      access: "guest",
      user_id: "u-guest",
    } as never) as unknown as { id: string };
    const t1 = mk({ title: "Own task", assigned_to_id: intern.id });
    mk({ title: "Someone else's", assigned_to_id: eht.id });
    mk({ title: "Guest's task", assigned_to_id: guest.id });

    const internScope = scopeFor(intern.id, "member", "user");
    expect(queryTasks(internScope, {}, { sort: "default", dir: "asc", page: 1 }).rows).toHaveLength(
      3,
    );
    expect(() => createTask(internScope, base)).toThrow(RuleError);
    expect(updateTask(internScope, t1.id, { next_step: "Call them" }).next_step).toBe("Call them");

    const guestScope = scopeFor(guest.id, "guest", "guest");
    const seen = queryTasks(guestScope, {}, { sort: "default", dir: "asc", page: 1 }).rows;
    expect(seen).toHaveLength(3);
    expect(() => createTask(guestScope, base)).toThrow(RuleError);
    expect(() => updateTask(guestScope, seen[0]!.id, { next_step: "x" })).toThrow(/read-only/);
    expect(() => addProgress(guestScope, seen[0]!.id, "hello")).toThrow(/read-only/);

    const director = saveLookup(admin, "members", {
      full_name: "Dee Manager",
      short_code: "DD",
      role: "intern",
      access: "manager",
      user_id: "u-dir",
    } as never) as unknown as { id: string };
    const dirScope = scopeFor(director.id, "manager", "manager");
    expect(queryTasks(dirScope, {}, { sort: "default", dir: "asc", page: 1 }).rows).toHaveLength(3);
    expect(createTask(dirScope, base).task_code).toBeTruthy();
  });

  it("only a Super User can appoint Admins, and the last Super User stays", () => {
    const d = getDB();
    const adminScope = scopeFor(d.members[0]!.id, "admin", "admin");
    expect(() =>
      saveLookup(adminScope, "members", {
        full_name: "New Boss",
        short_code: "NB",
        role: "manager",
        access: "admin",
      } as never),
    ).toThrow(/Super User/);
    // demoting both Super Users is refused for the last one
    saveLookup(admin, "members", { ...d.members[1]!, access: "admin" } as never);
    expect(() =>
      saveLookup(admin, "members", { ...d.members[0]!, access: "member" } as never),
    ).toThrow(/At least one/);
  });
});

describe("Responsible To", () => {
  it("replaces the old fixed groups: ageing rows follow who people are responsible to", () => {
    const d = getDB();
    const eht = d.members[0]!;
    const sm = d.members[1]!;
    const aamir = saveLookup(admin, "members", {
      full_name: "Aamir",
      short_code: "AM",
      role: "executive",
      access: "member",
      responsible_to_id: eht.id,
      is_active: true,
    } as never) as unknown as { id: string };
    const zed = saveLookup(admin, "members", {
      full_name: "Zed",
      short_code: "ZD",
      role: "user",
      access: "member",
      responsible_to_id: null,
      is_active: true,
    } as never) as unknown as { id: string };
    mk({ title: "Aamir task", assigned_to_id: aamir.id });
    mk({ title: "Zed task", assigned_to_id: zed.id });
    mk({ title: "Munir task", assigned_to_id: sm.id });

    const rows = dashboard(localCtx(admin), {}).ageing;
    expect(rows.map((r) => r.group)).toEqual(["Ehtisham", "Not set", "Total"]);
    expect(rows[0]).toMatchObject({ groupId: eht.id, total: 1 });
    expect(rows[1]).toMatchObject({ groupId: null, total: 2 });
    expect(rows[2]!.total).toBe(3);

    // the list filter behind each ageing cell gives the same numbers
    expect(queryTasks(admin, { state: "open", responsibleToId: eht.id }).total).toBe(1);
    expect(queryTasks(admin, { state: "open", responsibleToId: "none" }).total).toBe(2);
    const t = queryTasks(admin, { state: "open", responsibleToId: eht.id }).rows[0]!;
    expect(t.responsible_to_name).toBe("Ehtisham");
  });
});

describe("Default company", () => {
  it("is always exactly one company, set on the company itself", () => {
    const d = getDB();
    const first = d.companies[0]!;
    expect(first.is_default).toBe(true);
    expect(defaultCompanyId(d.companies)).toBe(first.id);

    // a second company becomes the default when switched on, and the first one stops being it
    const second = saveLookup(admin, "companies", {
      name: "Second Co",
      short_code: "SEC",
      is_active: true,
      is_default: true,
      sort_order: 2,
    } as never) as unknown as { id: string };
    expect(d.companies.filter((c) => c.is_default).map((c) => c.id)).toEqual([second.id]);
    expect(defaultCompanyId(d.companies)).toBe(second.id);

    // new companies are not the default; the default can't be unset, deactivated or deleted
    const third = saveLookup(admin, "companies", {
      name: "Third Co",
      short_code: "THI",
      is_active: true,
      is_default: false,
      sort_order: 3,
    } as never) as unknown as { id: string };
    expect(d.companies.filter((c) => c.is_default)).toHaveLength(1);
    expect(() =>
      saveLookup(admin, "companies", {
        ...d.companies.find((c) => c.id === second.id)!,
        is_default: false,
      } as never),
    ).toThrow(/another company/);
    expect(() =>
      saveLookup(admin, "companies", {
        ...d.companies.find((c) => c.id === second.id)!,
        is_active: false,
      } as never),
    ).toThrow(/default/);
    expect(() => deleteLookup(admin, "companies", second.id)).toThrow(/default/);
    expect(() => deleteLookup(admin, "companies", third.id)).not.toThrow();
  });
  it("tasks no longer have a default assignee: settings carry none", () => {
    expect(Object.keys(getDB().settings)).not.toContain("default_assignee_id");
    expect(Object.keys(getDB().settings)).not.toContain("default_company_id");
  });
});

describe("team member cards", () => {
  it("count each member's tasks as Open, In Progress and Closed (and they add up)", () => {
    const d = getDB();
    const eht = d.members[0]!;
    const sm = d.members[1]!;
    const t = (title: string, who: string, key: "not_started" | "in_progress" | "pending") =>
      mk({ title, assigned_to_id: who, status_id: statusByKey(key).id });
    t("a", eht.id, "not_started");
    t("b", eht.id, "pending");
    t("c", eht.id, "in_progress");
    const done = t("d", eht.id, "in_progress");
    updateTask(admin, done.id, { status_id: statusByKey("completed").id });
    t("e", sm.id, "in_progress");

    const rows = dashboard(localCtx(admin), {}).members;
    const e = rows.find((r) => r.id === eht.id)!;
    expect(e).toMatchObject({ open: 2, inProgress: 1, closed: 1, total: 4 });
    expect(rows.find((r) => r.id === sm.id)).toMatchObject({
      open: 0,
      inProgress: 1,
      closed: 0,
      total: 1,
    });
    // the three numbers match the lists behind them
    const open = d.statuses
      .filter((s) => !s.is_closed && s.system_key !== "in_progress")
      .map((s) => s.id);
    expect(queryTasks(admin, { assigneeId: eht.id, state: "open", statusIds: open }).total).toBe(
      e.open,
    );
    expect(
      queryTasks(admin, {
        assigneeId: eht.id,
        state: "open",
        statusIds: [statusByKey("in_progress").id],
      }).total,
    ).toBe(e.inProgress);
    expect(queryTasks(admin, { assigneeId: eht.id, state: "closed" }).total).toBe(e.closed);
  });
});

describe("projects and subtasks", () => {
  const person = (name: string, code: string, role: "user" | "intern" | "manager" = "user") =>
    saveLookup(admin, "members", {
      full_name: name,
      short_code: code,
      role,
      access: "member",
      user_id: "u-" + code,
      is_active: true,
    } as never) as unknown as { id: string };
  const scopeOf = (id: string, role: Scope["role"] = "user"): Scope => ({
    role,
    access: "member",
    memberId: id,
  });

  it("a task in a project takes the project's company", () => {
    const d = getDB();
    const other = saveLookup(admin, "companies", {
      name: "Other Co",
      short_code: "OTH",
      is_active: true,
      is_default: false,
      sort_order: 2,
    } as never) as unknown as { id: string };
    const pj = saveLookup(admin, "projects", {
      name: "Launch",
      company_id: other.id,
      assigned_to_id: d.members[1]!.id,
      is_active: true,
      sort_order: 1,
    } as never) as unknown as { id: string };
    const t = mk({ project_id: pj.id }); // base company is the default company
    expect(t.company_id).toBe(other.id);
    expect(t.project_name).toBe("Launch");
    expect(() => saveLookup(admin, "projects", { name: "No company" } as never)).toThrow(/company/);
    // moving an existing task into a project moves its company too
    const t2 = mk({ title: "Plain" });
    expect(t2.project_id).toBeNull();
    const moved = updateTask(admin, t2.id, { project_id: pj.id });
    expect(moved.company_id).toBe(other.id);
    expect(() => updateTask(admin, moved.id, { company_id: d.companies[0]!.id })).toThrow(
      /project's company/,
    );
    // a project with tasks can't be deleted or moved to another company
    expect(() => deleteLookup(admin, "projects", pj.id)).toThrow(/use/);
    expect(() => deleteLookup(admin, "companies", other.id)).toThrow(/projects/);
  });

  it("subtasks: any number, any assignee; a subtask assignee can add more; only the task's owner closes it", () => {
    const d = getDB();
    const a = person("Ann Owner", "AO");
    const b = person("Bob Helper", "BH");
    const c = person("Cy Third", "CT");
    const e = person("Eve Fourth", "EF");
    const parent = mk({
      title: "Big task",
      assigned_to_id: a.id,
      subtasks: [
        { title: "prep", assigned_to_id: b.id },
        { title: "collect", assigned_to_id: c.id },
      ],
    });
    expect(parent.subtask_total).toBe(2);

    // Bob sees the task through his subtask but cannot change the task itself
    const bob = scopeOf(b.id);
    expect(getTaskByCode(bob, parent.task_code)?.id).toBe(parent.id);
    expect(() => updateTask(bob, parent.id, { next_step: "x" })).toThrow(/assigned/);
    // ...and adds a subtask for Eve
    const added = addSubtask(bob, parent.id, { title: "review", assigned_to_id: e.id });
    expect(added.created_by).toBe(b.id);
    expect(listSubtasks(scopeOf(e.id), parent.id)).toHaveLength(3);
    // any number
    for (let i = 0; i < 20; i++)
      addSubtask(scopeOf(a.id), parent.id, { title: "n" + i, assigned_to_id: c.id });
    expect(listSubtasks(scopeOf(a.id), parent.id)).toHaveLength(23);

    // done: the assignee, the task owner or an admin
    const [prep, collect] = listSubtasks(scopeOf(a.id), parent.id);
    expect(updateSubtask(bob, prep!.id, { is_done: true }).is_done).toBe(true);
    expect(() => updateSubtask(bob, collect!.id, { is_done: true })).toThrow(/assigned to/);
    expect(updateSubtask(scopeOf(a.id), collect!.id, { is_done: true }).done_by).toBe(a.id);
    // only whoever added it, the owner or an admin edits it
    expect(() => updateSubtask(scopeOf(c.id), added.id, { title: "mine now" })).toThrow(
      /whoever added/,
    );

    // closing: only Ann (assigned to) or an admin, never a manager who isn't the assignee or a subtask assignee
    const done = statusByKey("completed").id;
    const mgr = person("Meg Manager", "MM", "manager");
    expect(() => updateTask(scopeOf(mgr.id, "manager"), parent.id, { status_id: done })).toThrow(
      /can close it/,
    );
    expect(updateTask(scopeOf(a.id), parent.id, { status_id: done }).state).toBe("Closed");
    // a task without subtasks keeps the old rule (a manager may close it)
    const plain = mk({ title: "Plain", assigned_to_id: a.id });
    expect(updateTask(scopeOf(mgr.id, "manager"), plain.id, { status_id: done }).state).toBe(
      "Closed",
    );
    // guests can't add
    expect(() =>
      addSubtask({ role: "guest", access: "guest", memberId: e.id }, parent.id, {
        title: "g",
        assigned_to_id: e.id,
      }),
    ).toThrow();
    // the timeline records subtask events
    const events = feedFor(admin, parent.id).map((f) => ("description" in f ? f.description : ""));
    expect(events.some((x) => /Subtask added: prep/.test(x))).toBe(true);
    expect(events.some((x) => /Subtask done: prep/.test(x))).toBe(true);
    // My subtasks lists what's assigned to a person
    expect(mySubtasks(bob).map((x) => x.title)).toEqual(["prep"]);
    void d;
  });

  it("member cards count projects led and open subtasks", () => {
    const d = getDB();
    const x = person("Xan", "XN");
    const t = mk({ assigned_to_id: d.members[0]!.id });
    addSubtask(admin, t.id, { title: "s1", assigned_to_id: x.id });
    addSubtask(admin, t.id, { title: "s2", assigned_to_id: x.id });
    saveLookup(admin, "projects", {
      name: "P1",
      company_id: d.companies[0]!.id,
      assigned_to_id: x.id,
      is_active: true,
      sort_order: 1,
    } as never);
    const card = dashboard(localCtx(admin), {}).members.find((m) => m.id === x.id)!;
    expect(card.subtasks).toBe(2);
    expect(card.projects).toBe(1);
    updateSubtask(admin, listSubtasks(admin, t.id)[0]!.id, { is_done: true });
    expect(dashboard(localCtx(admin), {}).members.find((m) => m.id === x.id)!.subtasks).toBe(1);
  });
});
