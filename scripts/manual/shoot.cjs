/**
 * Takes every screenshot used by the User Manual and the Tutorial, with numbered markers drawn on top,
 * and writes src/manual/figures.generated.ts (the file names, sizes and the text of each marker).
 *
 *   bun run dev            # in one terminal (http://127.0.0.1:8080)
 *   bun run manual:shots   # in another
 *
 * It runs the app in local mode with a made-up company ("Northwind Trading"), so no real data appears.
 * Pages that need the database are answered from saved, made-up data: see shoot-db.cjs.
 */
const { chromium } = require("playwright");
const shootDb = require("./shoot-db.cjs");
const XLSX = require("xlsx");
const fs = require("node:fs");
const path = require("node:path");

const BASE = process.env.BASE || "http://127.0.0.1:8080";
const OUT = path.resolve(__dirname, "../../public/manual/img");
const GEN = path.resolve(__dirname, "../../src/manual/figures.generated.ts");
fs.mkdirSync(OUT, { recursive: true });

/* ---------------------------------------------------------------- demo data */
function seedDemo() {
  const o = window.__ops;
  const d = o.getDB();
  const uid = () => crypto.randomUUID();
  const today = new Date();
  const iso = (off) => new Date(today.getTime() + off * 864e5).toISOString().slice(0, 10);
  // people
  const [aisha, omar] = d.members;
  Object.assign(aisha, {
    full_name: "Aisha Raza",
    short_code: "AR",
    role: "ceo",
    access: "super_user",
    email: "aisha@northwind.example",
  });
  Object.assign(omar, {
    full_name: "Omar Farooq",
    short_code: "OF",
    role: "coo",
    access: "admin",
    email: "omar@northwind.example",
  });
  const mk = (full_name, short_code, role, rt, access = "manager") => {
    const m = {
      id: uid(),
      full_name,
      short_code,
      email: short_code.toLowerCase() + "@northwind.example",
      user_id: uid(),
      role,
      access,
      responsible_to_id: rt,
      is_active: true,
    };
    d.members.push(m);
    return m;
  };
  const maya = mk("Maya Chen", "MC", "manager", omar.id);
  const daniel = mk("Daniel Ortiz", "DO", "executive", omar.id);
  const lena = mk("Lena Fischer", "LF", "assistant_manager", omar.id);
  const ravi = mk("Ravi Patel", "RP", "intern", maya.id, "member");
  const M = [aisha, omar, maya, daniel, lena, ravi];
  // a few settings changes for the Audit Log
  [
    [aisha, "team_members", "create", null, { name: "Ravi Patel" }, 9],
    [
      omar,
      "projects",
      "update",
      { name: "Website Relaunch", is_active: false },
      { name: "Website Relaunch", is_active: true },
      6,
    ],
    [
      aisha,
      "categories",
      "update",
      { name: "IT", color: "#4388d6" },
      { name: "IT & Systems", color: "#4388d6" },
      3,
    ],
    [omar, "companies", "create", null, { name: "Contoso Services" }, 1],
  ].forEach(([who, entity, action, old_value, new_value, ago]) =>
    d.audit.push({
      id: uid(),
      entity,
      entity_id: uid(),
      action,
      old_value,
      new_value,
      actor_id: who.id,
      occurred_at: new Date(today.getTime() - ago * 864e5).toISOString(),
    }),
  );
  // companies and projects
  d.companies[0].name = "Northwind Trading";
  d.companies[0].short_code = "NWT";
  const contoso = {
    id: uid(),
    name: "Contoso Services",
    short_code: "CON",
    is_default: false,
    is_active: true,
    sort_order: 2,
  };
  d.companies.push(contoso);
  const P = (name, company, lead, n) => {
    const p = {
      id: uid(),
      name,
      company_id: company.id,
      assigned_to_id: lead.id,
      is_active: true,
      sort_order: n,
    };
    d.projects.push(p);
    return p;
  };
  const web = P("Website Relaunch", d.companies[0], maya, 1);
  const audit = P("Q1 Audit", contoso, omar, 2);
  const onboard = P("Onboarding Programme", d.companies[0], lena, 3);
  const sc = { role: "admin", access: "super_user", memberId: aisha.id };
  const cat = (i) => d.categories[i].id;
  const pri = (i) => d.priorities[i].id;
  const st = (k) => o.statusByKey(k).id;
  const make = (title, details, c, who, p, status, raisedAgo, due, proj, subs) => {
    const t = o.createTask(sc, {
      title,
      details,
      category_id: cat(c),
      company_id: d.companies[0].id,
      project_id: proj ? proj.id : null,
      assigned_to_id: M[who].id,
      priority_id: pri(p),
      status_id: st("not_started"),
      due_date: null,
      subtasks: (subs || []).map((s) => ({ title: s[0], assigned_to_id: M[s[1]].id })),
    });
    const row = d.tasks.find((x) => x.id === t.id);
    const raised = iso(-raisedAgo);
    row.raised_date = raised;
    row.created_at = new Date(today.getTime() - raisedAgo * 864e5).toISOString();
    row.due_date = due === null ? null : iso(due);
    if (status !== "not_started") {
      o.updateTask(sc, t.id, { status_id: st(status) });
      if (status === "completed") row.closed_on = iso(-Math.max(1, Math.min(raisedAgo - 1, 3)));
    }
    return row;
  };
  make(
    "Renew trade licence",
    "Renew the trade licence with the municipal office before it lapses.",
    0,
    1,
    0,
    "not_started",
    40,
    -3,
  );
  make(
    "Approve spring campaign creative",
    "Review and approve the final creative for the spring campaign.",
    1,
    2,
    1,
    "in_progress",
    18,
    2,
    web,
  );
  make(
    "Send monthly sales report",
    "Compile and send the monthly sales report to management.",
    2,
    3,
    2,
    "not_started",
    3,
    0,
  );
  make(
    "Pay office rent",
    "Pay the quarterly office rent and file the receipt.",
    3,
    4,
    0,
    "pending",
    12,
    5,
  );
  make(
    "Replace router firmware",
    "Update the office router firmware and test the connection.",
    4,
    5,
    1,
    "in_progress",
    9,
    1,
  );
  make("Insurance renewal", "Renew the office insurance policy.", 6, 0, 2, "completed", 20, 0);
  const home = make(
    "Redesign homepage",
    "New homepage layout with the updated brand and clearer calls to action.",
    1,
    2,
    0,
    "in_progress",
    25,
    10,
    web,
    [
      ["Wireframes", 3],
      ["Copywriting", 4],
      ["Build the pages", 5],
      ["Quality check", 2],
    ],
  );
  make(
    "Quarterly audit preparation",
    "Prepare everything the auditors will ask for.",
    3,
    1,
    0,
    "in_progress",
    30,
    14,
    audit,
    [
      ["Collect invoices", 4],
      ["Reconcile bank statements", 3],
      ["Summary deck", 1],
    ],
  );
  make(
    "Staff onboarding checklist",
    "Checklist and welcome pack for the next intake.",
    5,
    4,
    1,
    "not_started",
    6,
    7,
    onboard,
    [
      ["Prepare laptops", 5],
      ["Book induction sessions", 4],
    ],
  );
  make(
    "Vendor contract review",
    "Review the renewal terms with legal.",
    0,
    0,
    1,
    "waiting",
    45,
    -10,
  );
  make(
    "Update employee handbook",
    "Add the new leave and travel policies.",
    5,
    2,
    2,
    "on_hold",
    70,
    null,
  );
  make(
    "Fix payroll export",
    "The payroll export drops the overtime column.",
    4,
    3,
    0,
    "not_started",
    95,
    -20,
  );
  make(
    "Book venue for annual meeting",
    "Shortlist and book a venue for 120 people.",
    0,
    1,
    1,
    "pending",
    4,
    21,
  );
  make(
    "Publish blog post",
    "Publish the customer story on the company blog.",
    1,
    2,
    2,
    "completed",
    14,
    0,
  );
  make(
    "Renew domain names",
    "Renew the three company domain names.",
    4,
    5,
    1,
    "not_started",
    2,
    30,
  );
  make(
    "Prepare board pack",
    "Collect the figures and slides for the board meeting.",
    2,
    0,
    0,
    "in_progress",
    8,
    4,
  );
  make(
    "Client feedback survey",
    "Send the satisfaction survey and summarise the answers.",
    2,
    3,
    2,
    "completed",
    33,
    0,
  );
  make("Order stationery", "Order paper, pens and folders.", 6, 4, 2, "not_started", 1, 6);
  // a finished subtask and a few progress notes
  const sub = d.subtasks.find((s) => s.task_id === home.id && s.title === "Copywriting");
  if (sub) {
    sub.is_done = true;
    sub.done_at = new Date().toISOString();
    sub.done_by = M[4].id;
  }
  o.addProgress(
    sc,
    home.id,
    "Wireframes approved by marketing. Copy is finished; build starts Monday.",
  );
  o.addProgress(
    sc,
    d.tasks.find((x) => x.title === "Prepare board pack").id,
    "Finance figures received. Waiting for the sales slides.",
  );
  window.localStorage.setItem("ops.session", aisha.id);
  window.localStorage.removeItem("nx.appearance");
  window.dispatchEvent(new Event("beforeunload"));
  return { ids: Object.fromEntries(M.map((m) => [m.short_code, m.id])), home: home.task_code };
}

/* ---------------------------------------------------------------- overlay */
async function overlay(page, boxes, out = 14) {
  await page.evaluate(
    ([boxes, out]) => {
      document.getElementById("__callouts")?.remove();
      const root = document.createElement("div");
      root.id = "__callouts";
      root.style.cssText = "position:fixed;inset:0;pointer-events:none;z-index:2147483647";
      const vw = window.innerWidth;
      for (const b of boxes) {
        const r = document.createElement("div");
        r.style.cssText = `position:absolute;left:${b.x - 3}px;top:${b.y - 3}px;width:${b.w + 6}px;height:${b.h + 6}px;border:2px solid #8a1c4a;border-radius:8px;background:rgba(138,28,74,.07)`;
        const n = document.createElement("div");
        const bx = Math.min(Math.max(b.x - out, 2), vw - 28);
        const by = Math.max(b.y - 14, 2);
        n.textContent = String(b.n);
        n.style.cssText = `position:absolute;left:${bx - (b.x - 3)}px;top:${by - (b.y - 3)}px;width:24px;height:24px;border-radius:50%;background:#8a1c4a;color:#fff;font:700 13px/24px system-ui,sans-serif;text-align:center;box-shadow:0 0 0 2px #fff`;
        r.appendChild(n);
        root.appendChild(r);
      }
      document.body.appendChild(root);
    },
    [boxes, out],
  );
}
const clearOverlay = (page) => page.evaluate(() => document.getElementById("__callouts")?.remove());

/* ---------------------------------------------------------------- helpers */
const R = {
  nav: (name) => (p) =>
    p.locator('aside[aria-label="Primary"]').getByRole("link", { name }).first(),
  btn:
    (name, o = {}) =>
    (p) =>
      p.getByRole("button", { name, ...o }).first(),
  role:
    (role, name, o = {}) =>
    (p) =>
      p.getByRole(role, { name, ...o }).first(),
  css: (sel) => (p) => p.locator(sel).first(),
  text:
    (t, o = {}) =>
    (p) =>
      p.getByText(t, o).first(),
  label:
    (t, o = {}) =>
    (p) =>
      p.getByLabel(t, o).first(),
  dlg: (name) => (p) => p.getByRole("dialog", name ? { name } : {}).first(),
};
const U = (p) => BASE + p;
const inDlg =
  (dlg, role, name, o = {}) =>
  (p) =>
    p
      .getByRole("dialog", { name: dlg })
      .getByRole(role, { name, ...o })
      .first();
const inNew = (role, name, o = {}) => inDlg("New Task", role, name, o);

const FIG = [];
const fig = (id, alt, o) => FIG.push({ id, alt, vp: [1440, 900], callouts: [], ...o });
const settle = (p, ms = 700) => p.waitForTimeout(ms);
const go = (route, wait) => async (p) => {
  await p.goto(U(route), { waitUntil: "networkidle" });
  if (wait) await wait(p);
  await settle(p);
};
const settingsTab = (tab, wait) => async (p) => {
  await p.goto(U("/settings"), { waitUntil: "networkidle" });
  await p.getByRole("tab", { name: tab }).waitFor();
  await p.getByRole("tab", { name: tab }).click();
  if (wait) await wait(p);
  await settle(p);
};
const openSection = (id) => async (p) => {
  const s = p.locator(`[data-section="${id}"]`);
  if ((await s.locator("[data-state=open]").count()) === 0)
    await s.locator("button").first().click();
  await settle(p, 400);
};
const openSetup = (id) => async (p) => {
  await settingsTab("Setup")(p);
  await openSection("setup-" + id)(p);
};
const openAppearance = (id) => async (p) => {
  await settingsTab("Appearance")(p);
  await openSection(id)(p);
};
const newTask = async (p) => {
  await p.getByRole("button", { name: "New Task" }).first().click();
  await p.getByRole("dialog", { name: "New Task" }).waitFor();
  await settle(p, 500);
};
const detail = (title) => async (p) => {
  await p.goto(U("/tasks?state=all"), { waitUntil: "networkidle" });
  await p.getByText(title, { exact: true }).first().click();
  await p.getByRole("region", { name: "Subtasks" }).waitFor();
  await settle(p);
};
const look = (o) => async (p) => {
  await p.addInitScript((a) => localStorage.setItem("nx.appearance", JSON.stringify(a)), o);
};
const chain =
  (...fns) =>
  async (p, ctx) => {
    for (const f of fns) await f(p, ctx);
  };

/* ---------------------------------------------------------------- figure list */
// -- signing in and the layout
fig(
  "m-layout",
  "The Nexus screen: navigation panel on the left, page header on top, page content in the middle",
  {
    prep: go("/", (p) => p.locator('[data-card="ageing"]').waitFor()),
    callouts: [
      ["**Navigation panel**: every page is one click away", R.css('aside[aria-label="Primary"]')],
      ["**New Task** opens the New Task window", R.btn("New Task", { exact: true })],
      [
        "**App menu**: your name, move tool bar, dark mode, full screen and Sign out",
        R.css('aside[aria-label="Primary"] button[aria-label="The NSGC Nexus menu"]'),
      ],
      [
        "**Global search**: press `/` anywhere to search every task you can see",
        R.css("#global-search"),
      ],
      [
        "**Quick Add** puts a one-line task in the list",
        (p) => p.getByRole("button", { name: "Quick Add" }).first(),
      ],
    ],
  },
);
const openAppMenu = async (p) => {
  await p.locator('aside button[aria-label="The NSGC Nexus menu"]').click();
  await settle(p, 500);
};
fig("m-panel", "The navigation panel", {
  clip: { x: 0, y: 0, width: 260, height: 900 },
  prep: go("/", (p) => p.locator('[data-card="ageing"]').waitFor()),
  callouts: [
    [
      "Click the icon and name for the **app menu**",
      R.css('aside button[aria-label="The NSGC Nexus menu"]'),
    ],
    ["Collapse the panel to icons only", R.btn("Collapse sidebar")],
    ["**Dashboard**: the overview", R.nav("Dashboard")],
    [
      "**My Projects / Tasks**: your own work. The red number is your overdue tasks",
      R.nav(/My Projects/),
    ],
    ["**Companies**, and the **Projects** inside them", R.nav("Companies")],
    ["**All Tasks**: the master list", R.nav("All Tasks")],
    ["**Categories**: click to open the list", R.btn("Categories")],
    ["**Work Tree**: companies, projects and tasks in one picture", R.nav("Work Tree")],
  ],
});
fig("m-app-menu", "The app menu under the app icon and name", {
  clip: { x: 0, y: 0, width: 520, height: 330 },
  prep: chain(
    go("/", (p) => p.locator('[data-card="ageing"]').waitFor()),
    openAppMenu,
  ),
  callouts: [
    ["Click the **app icon and name**", R.css('aside button[aria-label="The NSGC Nexus menu"]')],
    ["Your role and access level", R.css('[aria-label="App menu"] .meta')],
    [
      "**Move tool bar**: left, right, top or bottom",
      R.css('[aria-label="App menu"] [role="radiogroup"]'),
    ],
    ["**Dark mode** and **Full screen**", R.css('[aria-label="App menu"] label >> nth=0')],
    ["**Sign out**", R.btn("Sign out")],
  ],
});
fig("m-dock-top", "The navigation panel docked to the top of the screen", {
  prep: chain(
    look({
      mode: "light",
      light: "nexus",
      dark: "midnight",
      icons: "windows",
      bg: "theme",
      dock: "top",
    }),
    go("/", (p) => p.locator('[data-card="ageing"]').waitFor()),
  ),
  callouts: [
    [
      "The panel as a bar: pages, categories menu, New Task. Click the app name for its menu",
      R.css('aside[aria-label="Primary"]'),
    ],
  ],
});
fig("m-mobile-dash", "Nexus on a phone: the Dashboard with the bottom bar", {
  vp: [390, 844],
  mobile: true,
  prep: go("/", (p) => p.locator('[data-card="ageing"]').waitFor()),
  callouts: [
    ["Page title and global search", R.css("#global-search")],
    ["Filters fold into one button on a phone", R.btn(/^Filters/)],
    [
      "**Bottom bar**: Dashboard, Tasks, New Task (+), My Work, More",
      R.css('nav[aria-label="Mobile"]'),
    ],
  ],
});
fig("m-mobile-more", "The More sheet on a phone", {
  vp: [390, 844],
  mobile: true,
  prep: chain(go("/"), async (p) => {
    await p.getByRole("button", { name: "More" }).click();
    await settle(p, 500);
  }),
  callouts: [
    ["Categories", (p) => p.getByRole("dialog").getByText("Categories", { exact: true }).first()],
    ["Every other page, from Planner & Checks to Settings", R.btn("Projects", { exact: true })],
  ],
});

// -- dashboard
fig("m-dashboard", "The Dashboard", {
  full: true,
  prep: go("/", (p) => p.locator('[data-card="ageing"]').waitFor()),
  callouts: [
    [
      "**Filters**: company, person, category, priority, status and a date range",
      R.css(".filter-zone"),
    ],
    [
      "**KPI cards**: click a number to open the matching task list",
      R.css('[data-card="kpi:open"]'),
    ],
    [
      "**Company cards**, then **project cards**: open, in progress, closed and overdue tasks",
      R.css('[data-card^="co:"]'),
    ],
    [
      "**Team member cards**: tasks, Open, In Progress, Closed, projects led and open subtasks",
      R.css('[data-card^="mem:"]'),
    ],
    ["**Category cards**: open and closed tasks in each category", R.css('[data-card^="cat:"]')],
    [
      "**Task ageing analysis**: open tasks by days since raised, per person others are responsible to",
      R.css('[data-card="ageing"]'),
    ],
    [
      "**Attention lists**: overdue, due soon, high priority, no due date, quiet, long open",
      R.css('[data-card^="att:"]'),
    ],
  ],
});
fig("m-dash-companies", "Company cards and project cards", {
  clip: { x: 240, y: 290, width: 1200, height: 382 },
  prep: go("/", (p) => p.locator('[data-card^="proj:"]').first().waitFor()),
  callouts: [
    ["A **company**; the big number is all its tasks", R.css('[data-card^="co:"] a')],
    [
      "Its open tasks; click any number to see them",
      R.css('[data-card^="co:"] a[aria-label*="Open:"]'),
    ],
    ["A **project** and its company", R.css('[data-card^="proj:"] .meta >> nth=0')],
    ["How much of the project's work is closed", R.css('[data-card^="proj:"] [role="img"]')],
  ],
});
fig("m-dash-members", "A team member card", {
  clip: { x: 240, y: 180, width: 1200, height: 300 },
  prep: go("/", async (p) => {
    const card = p.locator('[data-card^="mem:"]').first();
    await card.waitFor();
    await card.evaluate((e) => window.scrollBy(0, e.getBoundingClientRect().top - 220));
  }),
  callouts: [
    ["Name and role; the big number is all the member's tasks", R.css('[data-card^="mem:"] a')],
    ["Projects they lead and subtasks still open for them", R.css('[data-card^="mem:"] p.meta')],
    [
      "**Open** (not started, pending, waiting, on hold)",
      R.css('[data-card^="mem:"] a[aria-label*="Open:"]'),
    ],
    ["**In Progress**", R.css('[data-card^="mem:"] a[aria-label*="In Progress:"]')],
    ["**Closed**", R.css('[data-card^="mem:"] a[aria-label*="Closed:"]')],
  ],
});
fig(
  "m-dash-edit",
  "Editing the Dashboard layout: drag a card by its grip, resize from the corner",
  {
    prep: go("/?edit=1", (p) => p.locator('[data-card="ageing"]').waitFor()),
    callouts: [
      [
        "The editing banner: **Reset** returns to the default layout, **Done** saves and leaves",
        R.css('[role="status"]'),
      ],
      [
        "**Grip**: drag to move the card",
        R.css('[data-card="kpi:open"] button[aria-label^="Move"]'),
      ],
      [
        "**Size** button: choose a width and height",
        R.css('[data-card="kpi:open"] button[aria-label^="Resize"]'),
      ],
    ],
  },
);
fig("m-card-styles", "Settings, Appearance: the ten card styles", {
  prep: chain(openAppearance("ap-cards")),
  callouts: [
    [
      "Pick one of ten designs; it applies to every dashboard card",
      R.role("radiogroup", "Dashboard card styles"),
    ],
    ["The same tools for **Reports, Charts & tables**", R.css('section[aria-label^="Reports"] a')],
  ],
});

// -- tasks
fig("m-tasks", "All Tasks", {
  prep: go("/tasks", (p) => p.locator("tbody tr").first().waitFor()),
  callouts: [
    ["**Quick Add**: type a title and press Enter", R.css('[aria-label="Quick add task"]')],
    ["**Open / Closed / All** tabs", R.text("Open", { exact: true })],
    [
      "**Search** by Task ID, title, details, update, MJT job ID or old S No",
      R.label("Search tasks"),
    ],
    ["**Filters** button", R.btn(/^Filters/)],
    ["**Columns** and **density** (comfortable / compact)", R.btn("Columns")],
    [
      "The list: click any row to open the task; click a status or priority to change it",
      R.css("tbody tr:first-child td:nth-child(3)"),
    ],
    ["Tick boxes to select tasks (managers and admins)", R.css('thead [role="checkbox"]')],
  ],
});
fig("m-tasks-filters", "The filters panel on All Tasks", {
  prep: chain(
    go("/tasks", (p) => p.locator("tbody tr").first().waitFor()),
    async (p) => {
      await p.getByRole("button", { name: /^Filters/ }).click();
      await settle(p, 500);
    },
  ),
  callouts: [
    ["Status, category, company and **project**", R.label("Status filter")],
    ["Assigned To, priority and flag", R.label("Assignee filter")],
    ["Due-date and raised-date ranges", R.label("Due from")],
  ],
});
fig("m-tasks-bulk", "Selecting several tasks: Move to category and Delete", {
  prep: chain(
    go("/tasks", (p) => p.locator("tbody tr").first().waitFor()),
    async (p) => {
      const b = p.getByRole("checkbox", { name: /^Select T-/ });
      await b.nth(0).click();
      await b.nth(1).click();
      await b.nth(2).click();
      await settle(p, 400);
    },
  ),
  callouts: [
    ["The selection bar shows how many are selected", R.css('[aria-label="Selected tasks"]')],
    ["**Move to category** (managers and admins)", R.btn("Move to category")],
    ["**Delete** (admins only)", R.btn("Delete", { exact: true })],
    ["The ticked rows", R.css("tbody tr:first-child td:nth-child(3)")],
  ],
});
fig("m-category", "A category page", {
  prep: chain(async (p) => {
    await p.goto(U("/"), { waitUntil: "networkidle" });
    await p.locator('[data-card^="cat:"] a').first().click();
    await p.waitForURL(/categories/);
    await p.locator("tbody tr").first().waitFor();
    await settle(p);
  }),
  callouts: [
    [
      "Counts for this category: Open, Overdue, Closed. Click one to filter",
      R.css("button >> text=Overdue"),
    ],
    ["**New Task** starts with this category already chosen", R.btn("New Task", { exact: true })],
    ["The same task list, limited to this category", R.css("tbody tr:first-child td:nth-child(3)")],
  ],
});

// -- task details and windows
fig("m-detail", "Task details", {
  vp: [1440, 1250],
  prep: detail("Redesign homepage"),
  callouts: [
    ["**Edit**: change any field in one form", R.btn("Edit task")],
    [
      "**More actions**: transfer to MJT, cancel, reopen, repeating, quarantine, delete",
      R.btn("More actions"),
    ],
    [
      "Click a status or priority pill to change it",
      R.css('[role="dialog"] button >> text=In Progress'),
    ],
    [
      "**Update Progress** adds a dated note; **Mark Completed** closes the task",
      R.btn("Update Progress"),
    ],
    ["**Overview** and **Timeline** tabs", R.role("tab", "Timeline")],
    [
      "Facts: category, company, **project**, assigned to, dates, ageing",
      R.css('[role="dialog"] dl'),
    ],
    ["**Subtasks**: tick them off, add more, change who each is for", R.role("region", "Subtasks")],
    ["Type a progress update here and press Enter", R.label("Add progress update")],
  ],
});
fig("m-detail-timeline", "The Timeline tab: every change, in order", {
  prep: chain(detail("Redesign homepage"), async (p) => {
    await p.getByRole("tab", { name: "Timeline" }).click();
    await settle(p, 600);
  }),
  callouts: [
    [
      "Each line says who did what and when: field changes, status changes, progress notes and subtask events",
      R.css('[role="tabpanel"][data-state="active"]'),
    ],
  ],
});
fig("m-edit", "The Edit task form", {
  prep: chain(detail("Redesign homepage"), async (p) => {
    await p.getByRole("button", { name: "Edit task" }).click();
    await p.getByRole("dialog", { name: /Edit T-/ }).waitFor();
    await settle(p, 500);
  }),
  callouts: [
    ["Title and details", R.label("Task Title")],
    [
      "**Company** is locked while a **project** is chosen",
      R.role("combobox", "Company", { exact: true }),
    ],
    ["**Project**: choosing one sets the company", R.role("combobox", "Project")],
    [
      "Assigned To (managers and admins), priority, due date, next step",
      R.role("combobox", "Assigned To"),
    ],
  ],
});
fig("m-newtask", "The New Task window", {
  prep: chain(go("/"), newTask),
  callouts: [
    [
      "**Drag the title bar** to move the window anywhere; arrow keys on the grip work too. Double-click resets",
      R.css('[data-testid="floating-handle"]'),
    ],
    ["Title and details (required)", inNew("textbox", "Task Title")],
    ["**Category** and **Company**", inNew("combobox", "Category", { exact: true })],
    ["**Project** (optional): picking one chooses its company", inNew("combobox", "Project")],
    ["**Assigned To**: every active team member; starts as you", inNew("combobox", "Assigned To")],
    ["Priority, status and a due date (required)", inNew("combobox", "Priority")],
    ["**Subtasks**: add as many as you need", inNew("region", "Subtasks")],
    [
      "**Save task**, or **Save & add another** to keep the window open",
      inNew("button", "Save task"),
    ],
  ],
});
fig("m-newtask-project", "Choosing a project sets and locks the company", {
  prep: chain(go("/"), newTask, async (p) => {
    const d = p.getByRole("dialog", { name: "New Task" });
    await d.getByRole("combobox", { name: "Project" }).click();
    await p.getByRole("option", { name: /Q1 Audit/ }).click();
    await settle(p, 500);
  }),
  callouts: [
    ["The project you picked", inNew("combobox", "Project")],
    [
      'The company changed to the project\'s company and is locked ("Set by the project")',
      inNew("combobox", "Company", { exact: true }),
    ],
  ],
});
fig("m-newtask-subtasks", "Subtasks in the New Task window", {
  prep: chain(go("/"), newTask, async (p) => {
    const d = p.getByRole("dialog", { name: "New Task" });
    await d.getByRole("button", { name: "Add subtask" }).click();
    await d.getByLabel("Subtask 1 activity").fill("Draft the proposal");
    await d.getByRole("button", { name: "Add subtask" }).click();
    await d.getByLabel("Subtask 2 activity").fill("Get the budget approved");
    await d.getByRole("combobox", { name: "Subtask 2 assigned to" }).click();
    await p.getByRole("option", { name: /Lena/ }).click();
    await settle(p, 500);
  }),
  callouts: [
    ["**Add subtask**: any number", inNew("button", "Add subtask")],
    ["The activity: what has to be done", (p) => p.getByLabel("Subtask 1 activity")],
    ["Who does it (a dropdown of every team member)", inNew("combobox", "Subtask 2 assigned to")],
    ["Remove a subtask you don't need", inNew("button", "Remove subtask 1")],
  ],
});

// -- my work, activity, calendar, reports
fig("m-my", "My Projects / Tasks", {
  as: "MC",
  full: true,
  prep: go("/my-tasks", (p) => p.locator("[data-project]").first().waitFor()),
  callouts: [
    ["**Projects** assigned to you, each with the tasks under it", R.css("[data-project]")],
    [
      "Your tasks, grouped: overdue, due today, in progress, waiting, upcoming, completed",
      R.css("section.card-surface >> nth=3"),
    ],
    ["**Subtasks assigned to me**: tick one when it is done", R.css('[aria-label="My subtasks"]')],
  ],
});
fig("m-activity", "Activity History", {
  prep: go("/activity", (p) =>
    p
      .getByText(/Task created|Status|Subtask/)
      .first()
      .waitFor(),
  ),
  callouts: [
    ["Filters: dates, task, person, event type, source", R.css(".filter-zone")],
    ["Events grouped by day, newest first", R.css("section >> nth=0")],
  ],
});
const tree = (view) => async (p) => {
  await go("/tree", (x) => x.locator("[data-task]").first().waitFor())(p);
  if (view) await p.getByRole("tab", { name: view }).click();
  await settle(p, 500);
};
fig("m-tree", "Work Tree, Tree view", {
  prep: tree(),
  callouts: [
    ["The four views", R.role("tab", "Tree")],
    ["Open or close every branch; **Options**", R.btn("Expand all")],
    ["Filters", R.css(".filter-zone")],
    [
      "A **company**, with closed tasks out of all its tasks",
      R.css("[data-company] button >> nth=0"),
    ],
    ["A **project** inside it", R.css("[data-project] button >> nth=0")],
    ["New task in this project", R.btn(/^New task in/)],
    ["A **task**: click to open it", R.css("[data-task] >> nth=0")],
  ],
});
fig("m-tree-chart", "Work Tree, Flow chart", {
  prep: tree("Flow chart"),
  callouts: [
    ["A **company**; click a box to close its branch", R.css("[data-company] button >> nth=0")],
    ["Its **projects**", R.css("[data-project] button >> nth=0")],
    ["Their **tasks**; click one to open it", R.css("[data-task] >> nth=0")],
  ],
});
fig("m-tree-steps", "Work Tree, Steps", {
  prep: tree("Steps"),
  callouts: [
    ["One block per **project**, with its company", R.css("[data-project] h2 >> nth=0")],
    ["Tasks move from left to right", R.css('[data-stage="todo"] >> nth=0')],
    ["Finished tasks", R.css('[data-stage="done"] >> nth=0')],
  ],
});
fig("m-tree-timeline", "Work Tree, Timeline", {
  prep: tree("Timeline"),
  callouts: [
    ["Dates", R.css('[data-view="timeline"] .meta >> nth=0')],
    ["A bar runs from the raised date to the due or closing date", R.css("[data-bar] >> nth=0")],
  ],
});
fig("m-calendar", "Calendar, month view", {
  prep: go("/calendar", (p) => p.getByRole("tab", { name: "Month" }).waitFor()),
  callouts: [
    ["**Month / Week / Day** views", R.role("tab", "Month")],
    ["Filter by category; show closed tasks", R.css(".filter-zone")],
    ["Tasks sit on their **due date**; red = overdue", R.css("section.card-surface >> nth=0")],
  ],
});
fig("m-reports-layout", "Moving and resizing the report cards", {
  prep: go("/reports?edit=true", (p) => p.locator("[data-report]").first().waitFor()),
  callouts: [
    ["**Reset** and **Done**", R.btn("Reset")],
    ["Grip: drag to move the card", R.btn("Move Open vs Closed")],
    ["Choose a width and height", R.btn("Resize Open vs Closed")],
  ],
});
fig("m-reports", "Reports", {
  prep: go("/reports", (p) => p.locator("[data-report]").first().waitFor()),
  callouts: [
    ["**Excel** and **PDF** export every report", R.btn("Excel")],
    ["Report filters", R.css(".filter-zone")],
    ["Each report is a chart plus a table", R.css("[data-report] >> nth=0")],
  ],
});

// -- settings
fig("m-settings-tabs", "Settings: the tabs (administrators see all of them)", {
  prep: settingsTab("Appearance"),
  callouts: [
    ["**Appearance**, **Setup**, **Access Control**, **Data Import**", R.role("tab", "Setup")],
    [
      "**Version & Build**, **User Manual** and **Tutorial** are for everyone",
      R.role("tab", "User Manual"),
    ],
  ],
});
fig("m-appearance", "Settings, Appearance", {
  full: true,
  prep: settingsTab("Appearance"),
  callouts: [
    [
      "**Preview**: a small copy of the app that follows your choices",
      R.css('[data-testid="appearance-preview"]'),
    ],
    [
      "**Themes and dark mode**: opening a section closes the others",
      R.css('[data-section="ap-themes"]'),
    ],
    [
      "**Background colours**, **panel position**, **icon packs**, **dashboard cards**",
      R.css('[data-section="ap-bg"]'),
    ],
  ],
});
fig("m-appearance-themes", "Appearance: themes", {
  full: true,
  prep: settingsTab("Appearance"),
  callouts: [
    ["The **dark mode** switch", R.role("switch", "Dark mode")],
    ["**Light themes**", R.role("radiogroup", "Light themes")],
    [
      "**Deep colour themes**: a light page with a dark-coloured panel",
      R.role("radiogroup", "Deep colour themes"),
    ],
    ["**Dark themes**", R.role("radiogroup", "Dark themes")],
  ],
});
fig("m-appearance-icons", "Appearance: icon packs, background colours and panel position", {
  full: true,
  prep: chain(openAppearance("ap-icons")),
  callouts: [["Seven icon packs restyle every icon in the app", R.role("radiogroup", "Icon pack")]],
});
fig("m-appearance-bg", "Appearance: background colours", {
  prep: chain(openAppearance("ap-bg")),
  callouts: [
    [
      'Twelve palettes for the page behind the cards; "Theme default" resets',
      R.role("radiogroup", "Background colour"),
    ],
  ],
});
fig("m-appearance-login", "Appearance: the ten login screens", {
  full: true,
  prep: chain(openAppearance("ap-login")),
  callouts: [
    [
      "Ten sign-in designs; **Preview full size** shows one before you choose",
      R.css('[role="radiogroup"][aria-label="Login screen"]'),
    ],
  ],
});
fig("m-appearance-dock", "Appearance: navigation panel position", {
  prep: chain(openAppearance("ap-dock")),
  callouts: [
    [
      "Left, Right, Top or Bottom (phones always use the bottom bar)",
      R.role("radiogroup", "Panel position"),
    ],
  ],
});
fig("m-setup-companies", "Setup, Companies, with the Default company switch", {
  prep: chain(openSetup("companies"), async (p) => {
    await p
      .locator('[data-section="setup-companies"]')
      .getByRole("button", { name: /Edit/ })
      .first()
      .click()
      .catch(() => {});
    await settle(p, 500);
  }),
  callouts: [
    [
      "Companies list: the **Default** badge marks the company new tasks start with",
      R.css('[data-section="setup-companies"]'),
    ],
    [
      "**Default company**: switching it on here moves the default; exactly one company is always the default",
      R.role("switch", "Default company"),
    ],
  ],
});
fig("m-setup-projects", "Setup, Projects", {
  prep: chain(openSetup("projects"), async (p) => {
    await p
      .locator('[data-section="setup-projects"]')
      .getByRole("button", { name: /Add project/ })
      .click();
    await settle(p, 500);
  }),
  callouts: [
    ["Project name", R.label("Project name")],
    ["**Company** the project belongs to", R.role("combobox", "Company")],
    [
      "**Assigned to (project lead)**: shows on that person's card and in My Projects / Tasks",
      R.role("combobox", /project lead/),
    ],
  ],
});
fig("m-setup-members", "Setup, Team Members: everyone, with role and access level", {
  prep: openSetup("members"),
  callouts: [
    ["**Add team member**", R.btn("Add team member")],
    [
      "Click a person to open their form",
      R.css('ul[aria-label="Team members"] li button >> nth=0'),
    ],
    [
      "Switch off someone who has left; their history stays",
      R.css('ul[aria-label="Team members"] [role="switch"] >> nth=0'),
    ],
  ],
});
fig("m-setup-categories", "Setup, Categories", {
  prep: openSetup("categories"),
  callouts: [
    [
      "Reorder with the arrows, switch on/off, edit the name, icon and colour",
      R.css('[data-section="setup-categories"]'),
    ],
  ],
});
fig("m-setup-priorities", "Setup, Priorities", {
  prep: openSetup("priorities"),
  callouts: [
    [
      "Priority names, their rank (1 is highest) and colour",
      R.css('[data-section="setup-priorities"]'),
    ],
  ],
});
fig("m-setup-statuses", "Setup, Statuses", {
  prep: openSetup("statuses"),
  callouts: [
    [
      "System statuses can be renamed and recoloured but not deleted, and cannot change between open and closed",
      R.css('[data-section="setup-statuses"]'),
    ],
  ],
});
fig("m-setup-taskid", "Setup, Task ID", {
  prep: openSetup("taskid"),
  callouts: [
    [
      "The prefix and the next number. The number can only go up",
      R.css('[data-section="setup-taskid"]'),
    ],
  ],
});
fig("m-setup-rules", "Setup, Dashboard Rules", {
  prep: openSetup("dashboard"),
  callouts: [
    [
      "Days that decide **Due this week**, **No recent update** and **Open a long time**",
      R.css('[data-section="setup-dashboard"]'),
    ],
  ],
});
fig("m-access", "Settings, Access Control", {
  prep: settingsTab("Access Control"),
  callouts: [
    ["The five **access levels** and what each can do", R.css("dl")],
    [
      "Everyone on the team and their level; **Open** goes to their form",
      R.css('ul[aria-label^="Team members"]'),
    ],
  ],
});
fig("m-import", "Settings, Data Import: instructions come first", {
  prep: settingsTab("Data Import"),
  callouts: [
    [
      "**Import instructions**: read these before you upload",
      R.css('[data-section="import-instructions"]'),
    ],
    ["The five steps of the import", R.css('ol[aria-label="Import steps"]')],
    ["**Choose file**: .xlsx, .xlsm, .xls or .csv", R.btn("Choose file")],
  ],
});
fig("m-audit", "Settings, Version & Build: the Audit Log", {
  prep: chain(settingsTab("Version & Build"), async (p) => {
    await p.getByRole("button", { name: /^Audit Log/ }).click();
    await settle(p, 900);
  }),
  callouts: [
    [
      "Every settings change and import: who, what, when (administrators only)",
      R.css('[data-section="ver-audit"] table'),
    ],
    ["Filter by date, user and action", R.css('[data-section="ver-audit"] .filter-zone')],
  ],
});
fig("m-version", "Settings, Version & Build", {
  prep: settingsTab("Version & Build"),
  callouts: [
    ["Version, build number, commit and build time", R.css("dl")],
    ["**Check for updates**", R.btn("Check for updates")],
  ],
});
fig("m-manual-tab", "Settings, User Manual", {
  prep: settingsTab("User Manual"),
  callouts: [
    ["Chapter list", R.css('nav[aria-label="Manual chapters"]')],
    [
      "**Download the whole manual** as a PDF. Each chapter also has its own download at the bottom of the page",
      R.role("link", /Download the whole User Manual/),
    ],
  ],
});

// -- tutorials: sequences
fig("t-newtask-1", "Step: click New Task", {
  prep: go("/", (p) => p.locator('[data-card="ageing"]').waitFor()),
  callouts: [["Click **New Task** (or press `N`)", R.btn("New Task", { exact: true })]],
});
fig("t-newtask-2", "Step: fill in the task", {
  prep: chain(go("/"), newTask, async (p) => {
    const d = p.getByRole("dialog", { name: "New Task" });
    await d.getByLabel("Task Title").fill("Prepare the supplier meeting");
    await d.getByLabel("Details / Action").fill("Agenda, price list and last year's figures.");
    await d.getByRole("combobox", { name: "Category", exact: true }).click();
    await p.getByRole("option", { name: /Admin & Ops/ }).click();
    await d.getByRole("combobox", { name: "Project" }).click();
    await p.getByRole("option", { name: /Website Relaunch/ }).click();
    await d.getByRole("button", { name: "Due Date" }).click();
    await p
      .getByRole("button", { name: "Next week" })
      .click()
      .catch(() => p.getByRole("button", { name: "Tomorrow" }).click());
    await settle(p, 500);
  }),
  callouts: [
    ["Type a clear title and what has to be done", inNew("textbox", "Task Title")],
    ["Choose the category; picking a **project** fills the company", inNew("combobox", "Project")],
    ["Pick a due date (it can't be in the past)", inNew("button", "Due Date")],
  ],
});
fig("t-newtask-3", "Step: the task appears in the list", {
  prep: chain(go("/"), newTask, async (p) => {
    const d = p.getByRole("dialog", { name: "New Task" });
    await d.getByLabel("Task Title").fill("Prepare the supplier meeting");
    await d.getByLabel("Details / Action").fill("Agenda, price list and last year's figures.");
    await d.getByRole("combobox", { name: "Category", exact: true }).click();
    await p.getByRole("option", { name: /Admin & Ops/ }).click();
    await d.getByRole("button", { name: "Due Date" }).click();
    await p.getByRole("button", { name: "Tomorrow" }).click();
    await d.getByRole("button", { name: "Save task" }).click();
    await settle(p, 800);
    await p.goto(U("/tasks"), { waitUntil: "networkidle" });
    await settle(p);
  }),
  callouts: [
    [
      "A toast confirms the new Task ID; the task is in All Tasks",
      R.text("Prepare the supplier meeting"),
    ],
  ],
});
fig("t-work-status", "Step: change the status from the list", {
  prep: chain(
    go("/tasks", (p) => p.locator("tbody tr").first().waitFor()),
    async (p) => {
      await p
        .getByRole("button", { name: /^Change status of T-/ })
        .nth(2)
        .click();
      await settle(p, 500);
    },
  ),
  callouts: [
    [
      "Click a status pill to open the list of statuses and pick one",
      R.css("[data-radix-popper-content-wrapper]"),
    ],
  ],
});
fig("t-work-progress", "Step: add a progress update", {
  prep: chain(detail("Approve spring campaign creative"), async (p) => {
    await p
      .getByLabel("Add progress update")
      .fill("Creative approved by marketing. Sending to print today.");
    await settle(p, 300);
  }),
  callouts: [
    [
      "Type the update and press **Enter**: it is dated and signed with your name",
      R.label("Add progress update"),
    ],
    ["Or use **Update Progress** for a larger box", R.btn("Update Progress")],
  ],
});
fig("t-work-complete", "Step: Mark Completed", {
  prep: detail("Replace router firmware"),
  callouts: [
    [
      "**Mark Completed** closes the task today and stops its ageing clock",
      R.btn("Mark Completed"),
    ],
  ],
});
fig("t-subtasks-1", "Step: add a subtask in the task details", {
  prep: chain(detail("Quarterly audit preparation"), async (p) => {
    await p.getByLabel("New subtask activity").fill("Send the audit schedule to Finance");
    await settle(p, 300);
  }),
  callouts: [
    ["Write what has to be done", R.label("New subtask activity")],
    ["Choose who does it", R.role("combobox", "New subtask assigned to")],
    ["Press **Add**", R.role("button", "Add", { exact: true })],
  ],
});
fig("t-subtasks-2", "Step: the person with a subtask sees it in My Projects / Tasks", {
  as: "LF",
  full: true,
  prep: go("/my-tasks", (p) => p.getByText("Subtasks assigned to me").waitFor()),
  callouts: [
    ["Subtasks assigned to you, with the task they belong to", R.css('[aria-label="My subtasks"]')],
  ],
});
fig("t-subtasks-3", "Step: tick a subtask done", {
  full: true,
  as: "LF",
  prep: go("/my-tasks", (p) => p.getByText("Subtasks assigned to me").waitFor()),
  callouts: [
    [
      "Tick the box when your part is finished",
      R.css('[aria-label="My subtasks"] [role="checkbox"]'),
    ],
  ],
});
fig("t-setup-1", "Step: open Setup", {
  prep: settingsTab("Setup"),
  callouts: [
    [
      "The **Setup** tab holds companies, projects, people, categories, priorities, statuses, Task ID and dashboard rules",
      R.role("tab", "Setup"),
    ],
  ],
});
fig("t-setup-company", "Step: add a company and make it the default", {
  prep: chain(openSetup("companies"), async (p) => {
    await p
      .locator('[data-section="setup-companies"]')
      .getByRole("button", { name: /Add company/ })
      .click();
    const d = p.getByRole("dialog");
    await d.getByLabel("Name").fill("Fabrikam Retail");
    await d.getByLabel("Short code").fill("FAB");
    await settle(p, 400);
  }),
  callouts: [
    [
      "Fill in the name and a short code; switch on **Default company** only if new tasks should start here",
      R.role("switch", "Default company"),
    ],
  ],
});
fig("t-setup-member", "Step: add a team member", {
  prep: chain(openSetup("members"), async (p) => {
    await p
      .locator('[data-section="setup-members"]')
      .getByRole("button", { name: /Add team member/ })
      .click();
    const d = p.getByRole("dialog");
    await d.getByLabel("Full name").fill("Nadia Hussain");
    await d.getByLabel(/Short code/).fill("NH");
    await d.getByLabel("Email").fill("nadia@northwind.example");
    await settle(p, 400);
  }),
  callouts: [
    ["Enter name and short code", R.label(/Full name/)],
    ["Choose the role and who she is responsible to", R.role("combobox", "Responsible to")],
    ["**Access level** (Super Users)", R.role("combobox", "Access level")],
  ],
});
fig("t-access-1", "Step: see the access levels", {
  prep: settingsTab("Access Control"),
  callouts: [
    [
      "Press **Open** next to a person to change their level in their form",
      R.css('ul[aria-label^="Team members"] a >> nth=0'),
    ],
  ],
});
fig("t-import-1", "Step: read the instructions, then choose a file", {
  prep: settingsTab("Data Import"),
  callouts: [["Click **Choose file** and pick your workbook", R.btn("Choose file")]],
});
fig("t-import-2", "Step: map the columns", {
  prep: chain(settingsTab("Data Import"), async (p) => {
    await p.setInputFiles("#import-file", {
      name: "tasks.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: IMPORT_XLSX(),
    });
    await p
      .getByText(/Map columns|column/i)
      .first()
      .waitFor();
    await settle(p, 900);
  }),
  full: true,
  callouts: [
    [
      "Each Nexus field is matched to a column in your file automatically; change any that are wrong",
      R.css('[data-section="import-instructions"] ~ * select, [role="combobox"] >> nth=0'),
    ],
  ],
});
fig("t-import-3", "Step: map the values", {
  prep: chain(settingsTab("Data Import"), async (p) => {
    await p.setInputFiles("#import-file", {
      name: "tasks.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: IMPORT_XLSX(),
    });
    await p.getByRole("button", { name: /Next: map values/ }).waitFor();
    await p.getByRole("button", { name: /Next: map values/ }).click();
    await settle(p, 900);
  }),
  full: true,
  callouts: [
    [
      "Match the names in your file (categories, people, statuses...) to the ones in Nexus, or create new ones",
      R.css('[role="combobox"] >> nth=0'),
    ],
  ],
});
fig("t-import-4", "Step: preview and import", {
  prep: chain(settingsTab("Data Import"), async (p) => {
    await p.setInputFiles("#import-file", {
      name: "tasks.xlsx",
      mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      buffer: IMPORT_XLSX(),
    });
    await p.getByRole("button", { name: /Next: map values/ }).click();
    await settle(p, 500);
    await p.getByRole("button", { name: /Next: validate/ }).click();
    await settle(p, 900);
  }),
  full: true,
  callouts: [
    [
      "Errors and warnings are listed per row. Nothing is saved until you click **Import**",
      R.css("button >> text=/^Import /"),
    ],
  ],
});
fig("t-personalize-1", "Step: choose a theme", {
  full: true,
  prep: chain(settingsTab("Appearance"), async (p) => {
    await p.getByRole("radio", { name: /^Ink Navy/ }).click();
    await settle(p, 500);
  }),
  callouts: [
    ["Click a theme: the preview and the whole app change at once", R.role("radio", /^Ink Navy/)],
    ["The preview shows your choices", R.css('[data-testid="appearance-preview"]')],
  ],
});
fig("t-personalize-2", "Step: a different icon pack and the panel on the right", {
  prep: chain(
    look({
      mode: "light",
      light: "lagoon",
      dark: "midnight",
      icons: "fedora",
      bg: "theme",
      dock: "right",
    }),
    go("/", (p) => p.locator('[data-card="ageing"]').waitFor()),
  ),
  callouts: [
    [
      "Lagoon Teal theme, Fedora icon pack, panel docked to the right",
      R.css('aside[aria-label="Primary"]'),
    ],
  ],
});
fig("t-dark", "Dark mode", {
  prep: chain(
    look({
      mode: "dark",
      light: "nexus",
      dark: "midnight",
      icons: "windows",
      bg: "theme",
      dock: "left",
    }),
    go("/", (p) => p.locator('[data-card="ageing"]').waitFor()),
    openAppMenu,
  ),
  callouts: [
    [
      "The dark mode switch is in the app menu; Settings, Appearance picks which dark theme",
      R.css('[aria-label="App menu"] label >> nth=0'),
    ],
  ],
});
fig("t-mobile-task", "A task on a phone", {
  vp: [390, 844],
  mobile: true,
  prep: chain(async (p) => {
    await p.goto(U("/tasks"), { waitUntil: "networkidle" });
    await p.getByText("Redesign homepage").first().click();
    await p.getByRole("region", { name: "Subtasks" }).waitFor();
    await settle(p);
  }),
  callouts: [
    ["**Edit** and **More actions** at the top", R.btn("Edit task")],
    ["Update Progress / Mark Completed", R.btn("Update Progress")],
  ],
});
fig("t-mobile-new", "New Task on a phone is a full-screen form", {
  vp: [390, 844],
  mobile: true,
  prep: chain(go("/"), async (p) => {
    await p.getByRole("button", { name: "New Task" }).first().click();
    await p.getByRole("dialog", { name: "New Task" }).waitFor();
    await settle(p, 500);
  }),
  callouts: [["Fill the form and use **Save task** at the bottom", R.btn("Save task")]],
});

/* ---------------------------------------------------------------- xlsx for the import tutorial */
function IMPORT_XLSX() {
  const rows = [
    [
      "Task",
      "Details / Action",
      "Category",
      "Company",
      "Assigned To",
      "Priority",
      "Status",
      "Due Date",
    ],
    [
      "Order new laptops",
      "Three laptops for the new intake",
      "IT & Systems",
      "Northwind Trading",
      "Daniel Ortiz",
      "High",
      "Not Started",
      "2027-01-15",
    ],
    [
      "Update the website footer",
      "New address and phone number",
      "Branding & Marketing",
      "Northwind Trading",
      "Maya Chen",
      "Medium",
      "In Progress",
      "2027-01-08",
    ],
    [
      "File the annual return",
      "Prepare and file the annual return",
      "Finance & Bills",
      "Contoso Services",
      "Omar Farooq",
      "High",
      "Pending",
      "2027-02-01",
    ],
  ];
  const ws = XLSX.utils.aoa_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Tasks");
  return XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
}

shootDb.figures({ fig, R, go, settle, settingsTab, openSetup, chain });

/* ---------------------------------------------------------------- run */
(async () => {
  const only = process.argv[2];
  const browser = await chromium.launch({
    args: ["--use-fake-ui-for-media-stream", "--use-fake-device-for-media-stream"],
  });
  // seed once, reuse the browser storage for every figure
  const seedCtx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const sp = await seedCtx.newPage();
  await sp.addInitScript(() => localStorage.setItem("ops.backend", "local"));
  await sp.goto(U("/"), { waitUntil: "networkidle" });
  await sp.evaluate(() => window.__ops.wipeLocalData());
  await sp.reload({ waitUntil: "networkidle" });
  await sp.getByRole("button", { name: /Ehtisham/ }).click();
  await sp.waitForTimeout(400);
  const info = await sp.evaluate(seedDemo);
  await sp.waitForTimeout(300);
  const state = await seedCtx.storageState();
  await seedCtx.close();

  const meta = [];
  const problems = [];
  const take = async (f) => {
    const [w, h] = f.vp;
    const db = f.db !== undefined;
    const ctx = db
      ? await shootDb.dbPage(browser, f, BASE)
      : await browser.newContext({
          viewport: { width: w, height: h },
          storageState: state,
          isMobile: !!f.mobile,
          hasTouch: !!f.mobile,
          deviceScaleFactor: 1,
        });
    const page = await ctx.newPage();
    page.__base = BASE;
    const errs = [];
    page.on("pageerror", (e) => errs.push(e.message));
    if (!db) await page.addInitScript(() => localStorage.setItem("ops.backend", "local"));
    if (f.as === null) await page.addInitScript(() => localStorage.removeItem("ops.session"));
    else if (f.as)
      await page.addInitScript((id) => localStorage.setItem("ops.session", id), info.ids[f.as]);
    try {
      await f.prep(page, info);
      // a whole-page picture is taken from the top, or the side panel ends up halfway down
      if (f.full) await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
      const boxes = [];
      let n = 0;
      for (const [label, find] of f.callouts) {
        n++;
        const loc = find(page);
        let box = null;
        try {
          await loc.waitFor({ state: "visible", timeout: 4000 });
          box = await loc.boundingBox();
        } catch {
          box = null;
        }
        if (!box) {
          problems.push(`${f.id}: callout ${n} "${label.slice(0, 40)}" not found`);
          continue;
        }
        const c = f.clip ?? { x: 0, y: 0, width: w, height: f.full ? Infinity : h };
        if (box.y < c.y - 1 || box.y >= c.y + c.height || box.x < c.x - 1 || box.x >= c.x + c.width)
          problems.push(`${f.id}: callout ${n} "${label.slice(0, 40)}" is outside the picture`);
        boxes.push({ n, x: box.x, y: box.y, w: box.width, h: box.height });
      }
      await overlay(page, boxes, db ? 25 : 14);
      const file = f.id + ".jpg";
      const shot = { path: path.join(OUT, file), type: "jpeg", quality: 78 };
      if (f.clip) shot.clip = f.clip;
      else if (f.full) shot.fullPage = true;
      await page.screenshot(shot);
      const dims = f.clip
        ? [f.clip.width, f.clip.height]
        : f.full
          ? await page.evaluate(() => [window.innerWidth, document.documentElement.scrollHeight])
          : [w, h];
      // keep only the callouts that were drawn, numbered as drawn
      const drawn = new Set(boxes.map((b) => b.n));
      meta.push({
        id: f.id,
        file,
        alt: f.alt,
        w: dims[0],
        h: dims[1],
        callouts: f.callouts
          .map(([l], i) => ({ n: i + 1, label: l }))
          .filter((c) => drawn.has(c.n)),
      });
      if (errs.length) problems.push(`${f.id}: page errors ${errs.join("; ").slice(0, 120)}`);
      process.stdout.write(`ok  ${f.id}\n`);
    } catch (e) {
      problems.push(`${f.id}: ${String(e.message).split("\n")[0]}`);
      process.stdout.write(`ERR ${f.id}\n`);
    }
    await ctx.close();
  };
  // a few pictures at a time; the first one alone, so the server is warm
  const todo = FIG.filter((f) => !only || f.id.startsWith(only));
  if (todo.length) await take(todo.shift());
  const worker = async () => {
    while (todo.length) await take(todo.shift());
  };
  await Promise.all(Array.from({ length: Number(process.env.JOBS || 4) }, worker));
  await browser.close();
  problems.push(...shootDb.finish());
  // merge with what an earlier run produced, so a partial run (node shoot.cjs m-panel) keeps the other figures
  const JSONF = path.resolve(__dirname, "figures.json");
  const known = fs.existsSync(JSONF) ? JSON.parse(fs.readFileSync(JSONF, "utf8")) : {};
  for (const m of meta) known[m.id] = m;
  const order = FIG.map((f) => f.id).filter((id) => known[id]);
  const all = Object.fromEntries(order.map((id) => [id, known[id]]));
  fs.writeFileSync(JSONF, JSON.stringify(all, null, 2));
  fs.writeFileSync(
    GEN,
    `// GENERATED by scripts/manual/shoot.cjs (bun run manual:shots). Do not edit by hand.\nimport type { Figure } from "./types";\nexport const FIGURES: Record<string, Figure> = ${JSON.stringify(all, null, 2)};\n`,
  );
  console.log(`\n${meta.length} screenshots, ${problems.length} problems`);
  problems.forEach((p) => console.log(" - " + p));
  if (problems.length) process.exitCode = 1;
})();
