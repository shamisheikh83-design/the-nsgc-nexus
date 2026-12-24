import type { Scope } from "./types";
/**
 * Integration test for the Supabase backend. It needs a real database, so it only runs when
 * PGRST_URL points at PostgREST (or Supabase) serving docs/database/schema.sql, and PGRST_JWT_SECRET
 * is the project's JWT secret:
 *   PGRST_URL=http://localhost:3100 PGRST_JWT_SECRET=... npx vitest run backend-supabase.int
 * Users used: admin 00000000-0000-0000-0000-0000000000a1 (linked to EHT) and
 *             user  00000000-0000-0000-0000-0000000000b2 (a "user" role member, short code PU).
 */
import { createHmac } from "node:crypto";
import * as XLSX from "xlsx";
import { beforeAll, describe, expect, it, vi } from "vitest";

const URL_ = process.env.PGRST_URL;
const SECRET = process.env.PGRST_JWT_SECRET ?? "";
const b64 = (o: object | Buffer) =>
  Buffer.from(o instanceof Buffer ? o : JSON.stringify(o)).toString("base64url");
const token = (sub: string) => {
  const h = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ sub, role: "authenticated", exp: Math.floor(Date.now() / 1000) + 3600 })}`;
  return `${h}.${b64(createHmac("sha256", SECRET).update(h).digest())}`;
};
const ADMIN = "00000000-0000-0000-0000-0000000000a1";
const USER = "00000000-0000-0000-0000-0000000000b2";
(globalThis as unknown as { __sub: string }).__sub = ADMIN;

vi.mock("@/integrations/supabase/client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  return {
    supabase: createClient(process.env.PGRST_URL ?? "http://localhost:1", "anon", {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input: RequestInfo | URL, init?: RequestInit) => {
          const h = new Headers(init?.headers);
          h.set(
            "Authorization",
            `Bearer ${(globalThis as unknown as { __tok: (s: string) => string }).__tok((globalThis as unknown as { __sub: string }).__sub)}`,
          );
          // supabase-js talks to {url}/rest/v1; a bare PostgREST serves the same API at the root
          const url = String(input instanceof Request ? input.url : input).replace(
            "/rest/v1/",
            "/",
          );
          return fetch(url, { ...init, headers: h });
        },
      },
    }),
  };
});
(globalThis as unknown as { __tok: typeof token }).__tok = token;

const d = URL_ && SECRET ? describe : describe.skip;

d("supabase backend (against a real database)", () => {
  let be: typeof import("./backend-supabase").supabaseBackend;
  let lk: Awaited<ReturnType<typeof be.lookups>>;
  let admin: Scope;
  let user: Scope;
  const as = (sub: string) => {
    (globalThis as unknown as { __sub: string }).__sub = sub;
  };
  const key = (k: string) => lk.statuses.find((s) => s.system_key === k)!.id;
  const input = (over: Record<string, unknown> = {}) => ({
    title: "Integration task",
    details: "details",
    category_id: lk.categories[0]!.id,
    company_id: lk.companies[0]!.id,
    assigned_to_id: admin.memberId,
    priority_id: lk.priorities[1]!.id,
    status_id: key("not_started"),
    due_date: null,
    ...over,
  });

  beforeAll(async () => {
    be = (await import("./backend-supabase")).supabaseBackend;
    lk = await be.lookups();
    admin = {
      role: "admin",
      access: "super_user",
      memberId: lk.members.find((m) => m.short_code === "EHT")!.id,
    };
    user = {
      role: "user",
      access: "member",
      memberId: lk.members.find((m) => m.short_code === "PU")!.id,
    };
  });

  it("reads reference data and settings", () => {
    expect(lk.statuses).toHaveLength(8);
    expect(lk.categories).toHaveLength(7);
    expect(lk.settings.due_soon_days).toBe(7);
  });

  it("creates with the next code, is idempotent on double submit, and lists it", async () => {
    const id = crypto.randomUUID();
    const a = await be.createTask(admin, input({ title: "Zebra alpha", mjt_job_id: "MJT-ZZ1" }), {
      idempotencyKey: id,
    });
    const b = await be.createTask(admin, input({ title: "Zebra alpha", mjt_job_id: "MJT-ZZ1" }), {
      idempotencyKey: id,
    });
    expect(b.id).toBe(a.id);
    expect(a.task_code).toMatch(/^T-\d{3,}$/);
    expect(a.flag).toBe("Set Due Date");
    expect(a.days_open).toBe(0);
    const page = await be.listTasks(
      admin,
      { state: "open", q: "zebra MJT-ZZ1" },
      { sort: "default", dir: "asc", page: 1, pageSize: 50 },
    );
    expect(page.total).toBe(1);
    expect(page.rows[0]!.assignee_code).toBe("EHT");
  });

  it("applies status rules and records history", async () => {
    const t = await be.createTask(admin, input({ title: "Status rules" }), {});
    await expect(be.updateTask(admin, t.id, { status_id: key("shifted_mjt") })).rejects.toThrow(
      /MJT Job ID/,
    );
    await expect(be.updateTask(admin, t.id, { status_id: key("cancelled") })).rejects.toThrow(
      /reason/,
    );
    const closed = await be.updateTask(admin, t.id, { status_id: key("completed") });
    expect(closed.state).toBe("Closed");
    expect(closed.closed_on).toBeTruthy();
    const re = await be.reopenTask(admin, t.id);
    expect(re.state).toBe("Open");
    expect(re.closed_on).toBeNull();
    await be.updateTask(admin, t.id, { title: "Status rules 2", due_date: "2099-01-01" });
    await be.addProgress(admin, t.id, "first");
    await be.addProgress(admin, t.id, "second");
    const feed = await be.feed(admin, t.id);
    const types = feed.map((e) => e.event_type);
    expect(types).toEqual(
      expect.arrayContaining(["created", "closed", "reopened", "field_changed", "progress_added"]),
    );
    expect(feed.filter((e) => e.kind === "update").map((e) => e.note)).toEqual(
      expect.arrayContaining(["first", "second"]),
    );
    expect((await be.getTask(admin, t.task_code))!.latest_update).toBe("second");
  });

  it("sorts, filters by flag/group and paginates on the server", async () => {
    const soon = await be.createTask(
      admin,
      input({
        title: "Sort soon",
        due_date: new Date(Date.now() + 2 * 864e5).toISOString().slice(0, 10),
      }),
      {},
    );
    const none = await be.createTask(admin, input({ title: "Sort none" }), {});
    const r = await be.listTasks(
      admin,
      { state: "open", q: "Sort" },
      { sort: "due", dir: "asc", page: 1, pageSize: 1 },
    );
    expect(r.rows).toHaveLength(1);
    expect(r.total).toBeGreaterThanOrEqual(2);
    expect(r.rows[0]!.id).toBe(soon.id);
    const f = await be.listTasks(
      admin,
      { state: "open", flag: "Set Due Date", q: "Sort none" },
      { sort: "code", dir: "desc", page: 1, pageSize: 50 },
    );
    expect(f.rows.map((x) => x.id)).toContain(none.id);
    const g = await be.listTasks(
      admin,
      { state: "open", responsibleToId: "00000000-0000-0000-0000-000000000000", q: "Sort none" },
      { sort: "default", dir: "asc", page: 1, pageSize: 50 },
    );
    expect(g.total).toBe(0);
  });

  it("scopes the user role and blocks reassignment and deletion", async () => {
    const mine = await be.createTask(
      admin,
      input({ title: "For PU", assigned_to_id: user.memberId }),
      {},
    );
    as(USER);
    const seen = await be.allViews(user);
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.every((t) => t.assigned_to_id === user.memberId)).toBe(true);
    await expect(be.updateTask(user, mine.id, { assigned_to_id: admin.memberId })).rejects.toThrow(
      /reassign/,
    );
    await expect(be.softDeleteTask(user, mine.id)).rejects.toThrow();
    await expect(be.createTask(user, input(), {})).rejects.toThrow();
    expect(
      (await be.updateTask(user, mine.id, { status_id: key("in_progress") })).status_name,
    ).toBe("In Progress");
    await expect(be.saveSettings(user, { due_soon_days: 9 })).rejects.toThrow();
    as(ADMIN);
  });

  it("manages settings and lookups with an audit trail", async () => {
    await be.saveLookup(admin, "companies", {
      name: "Test Co",
      short_code: "TST",
      sort_order: 9,
      is_active: true,
    });
    await expect(
      be.saveLookup(admin, "companies", { name: "Test Co", short_code: "X", is_active: true }),
    ).rejects.toThrow(/already exists/);
    const co = (await be.lookups()).companies.find((c) => c.name === "Test Co")!;
    await be.deleteLookup(admin, "companies", co.id);
    const sys = lk.statuses.find((s) => s.system_key === "pending")!;
    await expect(be.deleteLookup(admin, "statuses", sys.id)).rejects.toThrow();
    const max = await be.maxTaskNumber();
    await expect(be.saveSettings(admin, { next_task_number: 1 })).rejects.toThrow();
    await be.saveSettings(admin, { next_task_number: max + 50 });
    const next = await be.createTask(admin, input({ title: "After bump" }), {});
    expect(next.task_code).toBe(`T-${String(max + 50).padStart(3, "0")}`);
    expect((await be.audit(admin)).length).toBeGreaterThan(0);
  });

  it("rolls task codes over from T-999 to T-1000 (and keeps counting)", async () => {
    await be.saveSettings(admin, { next_task_number: 999 });
    const a = await be.createTask(admin, input({ title: "Rollover a" }), {});
    const b = await be.createTask(admin, input({ title: "Rollover b" }), {});
    const c = await be.createTask(admin, input({ title: "Rollover c" }), {});
    expect([a.task_code, b.task_code, c.task_code]).toEqual(["T-999", "T-1000", "T-1001"]);
  });

  it("imports in one transaction and creates nothing the second time", async () => {
    const { buildPlan, autoMatch, TASK_FIELDS, HISTORY_FIELDS, parseWorkbook } =
      await import("./importer");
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
        "T-9001",
        1,
        "Imp A",
        "Detail A",
        "Finance & Bills",
        "",
        "EHT",
        "H",
        "Done",
        "Paid",
        "05/11/2026",
        "10/11/2026",
        "",
      ],
      [
        "",
        2,
        "Imp no id",
        "Detail B",
        "IT & Systems",
        "",
        "EHT",
        "",
        "WIP",
        "",
        "06/11/2026",
        "",
        "",
      ],
    ]);
    const hs = XLSX.utils.aoa_to_sheet([
      ["Task ID", "Update Date", "Update"],
      ["T-9001", "09/11/2026", "Cheque sent"],
      ["T-0000", "09/11/2026", "Orphan"],
    ]);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Ops Tasks");
    XLSX.utils.book_append_sheet(wb, hs, "Update History");
    const w = parseWorkbook(
      XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer,
      "ops.xlsx",
    );
    const run = async () => {
      const ctx = await be.importContext();
      const plan = buildPlan(
        {
          taskRows: w.sheets[0]!.rows,
          historyRows: w.sheets[1]!.rows,
          map: autoMatch(w.sheets[0]!.headers, TASK_FIELDS) as never,
          hmap: autoMatch(w.sheets[1]!.headers, HISTORY_FIELDS) as never,
          values: { category: {}, company: {}, assignee: {}, priority: {}, status: {} },
        },
        ctx,
      );
      return be.importCommit(admin, plan, "ops.xlsx");
    };
    const s1 = await run();
    expect(s1.imported).toBe(2);
    expect(s1.historyImported).toBe(1);
    expect(s1.historyUnmatched).toBe(1);
    const t = (await be.getTask(admin, "T-9001"))!;
    expect(t.source).toBe("imported");
    expect(t.state).toBe("Closed");
    expect(t.latest_update).toBe("Cheque sent");
    const total = (await be.allViews(admin)).length;
    const s2 = await run();
    expect(s2.imported).toBe(0);
    expect((await be.allViews(admin)).length).toBe(total);
  });

  it("acceptance 10-12: dashboard RPC numbers equal the lists they open; category page parity; user scoping", async () => {
    const { categoryStats, dashToTaskFilters } = await import("./queries");
    const { addDays, todayPK } = await import("./dates");
    const day = (n: number) => addDays(todayPK(), n);
    const sm = lk.members.find((m) => m.short_code === "SM")!;
    const cats = lk.categories;
    const seed = [
      { due: day(-3), who: admin.memberId, cat: 0, pri: 0 },
      { due: day(-9), who: sm.id, cat: 1, pri: 1 },
      { due: day(0), who: admin.memberId, cat: 0, pri: 2 },
      { due: day(5), who: sm.id, cat: 2, pri: 0 },
      { due: day(30), who: user.memberId, cat: 2, pri: 1 },
      { due: null, who: admin.memberId, cat: 3, pri: 2 },
      { due: null, who: user.memberId, cat: 0, pri: 0 },
    ];
    const made = [];
    for (const [i, x] of seed.entries()) {
      // an overdue task needs a raised date before its due date
      made.push(
        await be.createTask(
          admin,
          input({
            title: `Parity ${i}`,
            assigned_to_id: x.who,
            category_id: cats[x.cat]!.id,
            priority_id: lk.priorities[x.pri]!.id,
            due_date: x.due ?? null,
            raised_date: x.due && x.due < day(0) ? day(-20) : undefined,
          }),
          {},
        ),
      );
    }
    await be.updateTask(admin, made[3]!.id, { status_id: key("completed") });
    await be.updateTask(admin, made[4]!.id, { status_id: key("cancelled") }, { reason: "parity" });

    const f = {};
    const dash = await be.dashboard!(admin, f);
    const count = async (filters: object) =>
      (
        await be.listTasks(admin, filters as never, {
          sort: "default",
          dir: "asc",
          page: 1,
          pageSize: 1,
        })
      ).total;
    const high = lk.priorities.find((p) => p.rank === 1)!.id;
    const kpiLists: [keyof typeof dash.kpis, object][] = [
      ["open", { state: "open" }],
      ["mine", { state: "open", assigneeId: admin.memberId }],
      ["overdue", { state: "open", flag: "Overdue" }],
      ["noDue", { state: "open", flag: "Set Due Date" }],
      ["closed30", { state: "closed", closedWithinDays: 30 }],
      ["closedAll", { state: "closed" }],
    ];
    for (const [k, filters] of kpiLists)
      expect(await count(filters), `KPI ${k}`).toBe(dash.kpis[k]);
    expect(dash.kpis.open).toBeGreaterThanOrEqual(5);
    for (const row of dash.ageing) {
      const g = row.group === "Total" ? undefined : row.group;
      for (const [b, n] of Object.entries(row.bands))
        expect(await count({ state: "open", group: g, band: b }), `ageing ${row.group} ${b}`).toBe(
          n,
        );
      expect(await count({ state: "open", group: g }), `ageing ${row.group} total`).toBe(row.total);
    }
    for (const c of dash.categories) {
      expect(await count({ state: "open", categoryId: c.category.id })).toBe(c.open);
      expect(await count({ state: "closed", categoryId: c.category.id })).toBe(c.closed);
    }
    const att = Object.fromEntries(dash.attention.map((g) => [g.key, g.count]));
    expect(await count({ state: "open", flag: "Overdue" })).toBe(att.overdue);
    expect(await count({ state: "open", flag: "Due This Week" })).toBe(att.soon);
    expect(await count({ state: "open", priorityId: high })).toBe(att.high);
    expect(await count({ state: "open", flag: "Set Due Date" })).toBe(att.nodue);
    expect(await count({ state: "open", stale: true })).toBe(att.stale);
    expect(await count({ state: "open", longPending: true })).toBe(att.long);
    expect(dash.attention.find((g) => g.key === "overdue")!.items.length).toBeGreaterThan(0);

    // dashboard filters carry through to the same list
    const filtered = await be.dashboard!(admin, { assigneeId: sm.id, categoryId: cats[1]!.id });
    expect(
      await count({
        ...dashToTaskFilters({ assigneeId: sm.id, categoryId: cats[1]!.id }),
        state: "open",
      }),
    ).toBe(filtered.kpis.open);

    // 11: category page stats equal the All Tasks list filtered to that category
    const views = await be.allViews(admin);
    for (const c of cats) {
      const st = categoryStats({ views, d: lk, today: todayPK() }, c.id);
      expect(await count({ state: "open", categoryId: c.id })).toBe(st.open);
      expect(await count({ state: "open", flag: "Overdue", categoryId: c.id })).toBe(st.overdue);
      expect(await count({ state: "closed", categoryId: c.id })).toBe(st.closed);
    }

    // 12: a user-role account sees only its own tasks, in the dashboard too
    as(USER);
    const mine = (
      await be.listTasks(
        user,
        { state: "open" },
        { sort: "default", dir: "asc", page: 1, pageSize: 100 },
      )
    ).rows;
    expect(mine.length).toBeGreaterThan(0);
    expect(mine.every((t) => t.assigned_to_id === user.memberId)).toBe(true);
    const udash = await be.dashboard!(user, {});
    expect(udash.kpis.open).toBe(mine.length);
    as(ADMIN);
  });
});
