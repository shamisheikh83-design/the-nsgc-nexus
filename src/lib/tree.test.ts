import { beforeEach, describe, expect, it } from "vitest";
import { addDays, setClock, todayPK } from "./dates";
import { localCtx } from "./queries";
import {
  createTask,
  getDB,
  resetDB,
  saveLookup,
  statusByKey,
  updateTask,
  type NewTaskInput,
} from "./store";
import { buildTree, stageOf, timeline } from "./tree";
import { defaultCompanyId, type Scope } from "./types";

let admin: Scope;
let base: NewTaskInput;
let co2: string, p1: string, p2: string;
beforeEach(() => {
  setClock(() => new Date("2026-12-30T08:00:00Z"));
  resetDB();
  const d = getDB();
  const a = d.members.find((m) => m.access === "super_user")!;
  admin = { role: "admin", memberId: a.id, access: "super_user" } as Scope;
  const co1 = defaultCompanyId(d.companies);
  saveLookup(admin, "companies", { name: "Second Co", short_code: "SEC" } as never);
  co2 = getDB().companies.find((c) => c.name === "Second Co")!.id;
  saveLookup(admin, "projects", { name: "Alpha", company_id: co1 } as never);
  saveLookup(admin, "projects", { name: "Beta", company_id: co2 } as never);
  p1 = getDB().projects.find((p) => p.name === "Alpha")!.id;
  p2 = getDB().projects.find((p) => p.name === "Beta")!.id;
  base = {
    title: "x",
    details: "x",
    category_id: d.categories[0]!.id,
    company_id: co1,
    assigned_to_id: a.id,
    priority_id: d.priorities[0]!.id,
    status_id: statusByKey("not_started").id,
  } as NewTaskInput;
  createTask(admin, { ...base, title: "One", project_id: p1 });
  createTask(admin, {
    ...base,
    title: "Two",
    project_id: p1,
    status_id: statusByKey("in_progress").id,
  });
  createTask(admin, { ...base, title: "Loose" });
  const three = createTask(admin, { ...base, title: "Three", company_id: co2, project_id: p2 });
  updateTask(admin, three.id, { status_id: statusByKey("completed").id });
});
const build = (f = {}) => {
  const c = localCtx(admin);
  return buildTree(c.views, c.d, f);
};

describe("work tree", () => {
  it("puts every task under its own company and project, once", () => {
    const t = build();
    const all = t.flatMap((c) => c.projects.flatMap((p) => p.tasks));
    expect(all).toHaveLength(localCtx(admin).views.length);
    expect(new Set(all.map((x) => x.id)).size).toBe(all.length);
    for (const c of t)
      for (const p of c.projects)
        for (const x of p.tasks) {
          expect(x.company_id).toBe(c.id);
          expect(x.project_id ?? null).toBe(p.id);
        }
  });
  it("keeps tasks without a project in their own branch, last", () => {
    const c = build()[0]!;
    expect(c.projects.map((p) => p.name)).toEqual(["Alpha", "No project"]);
    expect(c.total).toBe(3);
  });
  it("counts by status and works out progress", () => {
    const [a, b] = build();
    expect(a!.projects[0]).toMatchObject({ total: 2, open: 1, inProgress: 1, closed: 0, pct: 0 });
    expect(b).toMatchObject({ total: 1, closed: 1, pct: 100 });
  });
  it("filters by company, project, state and text", () => {
    expect(build({ companyId: co2 }).map((c) => c.name)).toEqual(["Second Co"]);
    expect(build({ projectId: p1 }).flatMap((c) => c.projects.map((p) => p.name))).toEqual([
      "Alpha",
    ]);
    expect(build({ state: "closed" }).map((c) => c.name)).toEqual(["Second Co"]);
    expect(build({ q: "two" })[0]!.total).toBe(1);
  });
  it("shows empty projects only when asked, and never for a search", () => {
    saveLookup(admin, "projects", { name: "Gamma", company_id: co2 } as never);
    const names = (f = {}) => build(f).flatMap((c) => c.projects.map((p) => p.name));
    expect(names()).not.toContain("Gamma");
    expect(names({ empty: true })).toContain("Gamma");
    expect(names({ empty: true, q: "two" })).toEqual(["Alpha"]);
  });
  it("maps a status to its step", () => {
    const s = (state: "Open" | "Closed", status_key: string | null) =>
      stageOf({ state, status_key } as never);
    expect([
      s("Open", "not_started"),
      s("Open", "in_progress"),
      s("Open", "on_hold"),
      s("Open", null),
      s("Closed", "cancelled"),
    ]).toEqual(["todo", "doing", "waiting", "waiting", "done"]);
  });
  it("keeps timeline bars inside the chart", () => {
    const v = localCtx(admin).views.map((t, i) => ({
      ...t,
      raised_date: addDays(todayPK(), -i * 5),
      due_date: addDays(todayPK(), i * 3),
      closed_on: null,
    }));
    const x = timeline(v, todayPK());
    for (const t of v) {
      const b = x.bar(t);
      expect(b.left).toBeGreaterThanOrEqual(0);
      expect(b.width).toBeGreaterThan(0);
      expect(b.left + b.width).toBeLessThanOrEqual(100.001);
    }
    expect(x.today).toBeGreaterThan(0);
    expect(timeline([], todayPK()).ticks.length).toBeGreaterThan(0);
  });
});
