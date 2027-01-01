/**
 * Pictures of the modules that need the database (Projects, Team, Voice and so on).
 *
 * Normally it REPLAYS the answers saved in db-answers.json, so no database is needed and none is contacted.
 * To save new answers after a change in the app or in seed-db.sql, start a TEST copy of the database API with
 * seed-db.sql loaded, then:  RECORD=http://127.0.0.1:55321 node scripts/manual/shoot.cjs m-db
 */
const fs = require("node:fs");
const path = require("node:path");
const FILE = path.resolve(__dirname, "db-answers.json");
const RECORD = process.env.RECORD;
const saved = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, "utf8")) : { answers: {} };
if (RECORD) saved.now = new Date().toISOString();
const missing = new Set();
const named = (t) =>
  t
    .replaceAll("admin@test.local", "aisha@northwind.example")
    .replaceAll("user@test.local", "ravi@northwind.example");
const cors = {
  "access-control-allow-origin": "*",
  "access-control-allow-headers": "*, authorization",
  "access-control-allow-methods": "*",
  "access-control-expose-headers": "content-range",
};

/** Every database request of the page is answered here; nothing leaves this computer in replay. */
async function answer(ctx, who) {
  // sample numbers for the quota monitor
  await ctx.route("**/site-info.json", (r) =>
    r.fulfill({ json: { bytes: 67e6, repo: "northwind/nexus" } }),
  );
  await ctx.route("https://api.github.com/**", (r) =>
    r.fulfill({
      headers: cors,
      json: r.request().url().includes("/runs") ? { total_count: 4 } : { size: 340000 },
    }),
  );
  await ctx.route(/\/(rest|auth|storage|functions)\/v1\//, async (route) => {
    const q = route.request();
    if (q.method() === "OPTIONS") return route.fulfill({ status: 204, headers: cors });
    const u = new URL(q.url());
    const body = u.pathname.includes("/auth/") ? "" : (q.postData() ?? "");
    const prefer = q.headers().prefer ?? "";
    const single = (q.headers().accept ?? "").includes("pgrst.object") ? "1" : "";
    const range = q.headers().range ?? "";
    const key = [who, q.method(), u.pathname + u.search, body, prefer, single, range].join("|");
    if (RECORD) {
      const r = await fetch(RECORD + u.pathname + u.search, {
        method: q.method(),
        headers: Object.fromEntries(
          Object.entries(await q.allHeaders()).filter(
            ([k]) => !/^(host|connection|content-length|accept-encoding|origin|referer|:)/.test(k),
          ),
        ),
        body: q.postData() ?? undefined,
      });
      const text = await r.text();
      saved.answers[key] = {
        s: r.status,
        r: r.headers.get("content-range") ?? undefined,
        // the sign-in tokens belong to the test copy; their signature is dropped before saving
        b: named(text).replace(/(eyJ[\w-]+\.eyJ[\w-]+)\.[\w-]+/g, "$1.x"),
      };
      return route.fulfill({
        status: r.status,
        headers: {
          ...cors,
          "content-type": "application/json",
          ...(r.headers.get("content-range")
            ? { "content-range": r.headers.get("content-range") }
            : {}),
        },
        body: named(text),
      });
    }
    const a = saved.answers[key];
    if (!a) {
      // the Dashboard may load for a moment before the page we picture; its answer does not matter
      if (!u.pathname.endsWith("/dashboard_data")) missing.add(key.slice(0, 160));
      return route.fulfill({
        status: 200,
        headers: cors,
        contentType: "application/json",
        body: "[]",
      });
    }
    return route.fulfill({
      status: a.s,
      headers: {
        ...cors,
        "content-type": "application/json",
        ...(a.r ? { "content-range": a.r } : {}),
      },
      body: a.s === 204 ? "" : a.b,
    });
  });
}

const states = {};
/** A page signed in as admin (Aisha), manager (Maya) or user (Ravi); `false` = not signed in. */
async function dbPage(browser, f, base) {
  const make = async (state) => {
    const ctx = await browser.newContext({
      viewport: { width: f.vp[0], height: f.vp[1] },
      isMobile: !!f.mobile,
      hasTouch: !!f.mobile,
      deviceScaleFactor: 1,
      storageState: state,
      permissions: ["microphone"],
      serviceWorkers: "block",
      timezoneId: "Asia/Karachi",
    });
    await ctx.clock.setFixedTime(new Date(saved.now));
    await answer(ctx, f.db || "out");
    return ctx;
  };
  if (f.db)
    states[f.db] ??= (async () => {
      const ctx = await make();
      const p = await ctx.newPage();
      await p.goto(base + "/", { waitUntil: "networkidle" });
      await p.fill("#si-email", f.db + "@test.local");
      await p.fill("#si-pw", "secret1");
      await p.click("button[type=submit]");
      await p.waitForSelector("#si-email", { state: "detached" });
      await p.waitForTimeout(1000);
      const state = await ctx.storageState();
      await ctx.close();
      return state;
    })();
  return make(f.db ? await states[f.db] : undefined);
}
function finish() {
  if (RECORD) fs.writeFileSync(FILE, JSON.stringify(saved));
  return [...missing].map((m) => "no saved answer: " + m);
}

/* ---------------------------------------------------------------- figures */
module.exports = { dbPage, finish, figures };
function figures({ fig, R, go, settle, settingsTab, openSetup, chain }) {
  const db = (id, alt, o) => fig(id, alt, { db: "admin", vp: [1440, 720], ...o });
  const click = (find) => async (p) => {
    await find(p).click();
    await settle(p, 600);
  };
  const T =
    (t, exact = true) =>
    (p) =>
      p.getByText(t, { exact }).first();
  const dlg = (p) => p.getByRole("dialog").last();
  const inDlg = (name) => (p) => dlg(p).getByRole("button", { name }).first();
  const lab = (t) => (p) =>
    dlg(p)
      .getByText(new RegExp(`^${t}`))
      .first();
  const reg = (name) => (p) => p.getByRole("region", { name });
  const card = (t) => (p) => p.locator("li").filter({ hasText: t }).first();
  const page = (route, text) => go(route, (p) => p.getByText(text).first().waitFor());
  const task = (title) => async (p) => {
    await p.goto(p.__base + "/tasks?state=all", { waitUntil: "networkidle" });
    await p.getByText(title, { exact: true }).first().click();
    await p.getByRole("region", { name: "Planning" }).waitFor();
    await settle(p);
  };

  db("m-db-signin", "Signing in with email and password", {
    db: false,
    prep: go("/", (p) => p.locator("#si-email").waitFor()),
    callouts: [
      ["The **email** a Super User used for your login", R.css("#si-email")],
      ["Your **password** (a temporary one the first time)", R.css("#si-pw")],
      ["**Sign in**", R.css("button[type=submit]")],
    ],
  });
  db("m-db-projects", "Projects: one card per project", {
    prep: page("/projects", "Website Relaunch"),
    callouts: [
      ["**New project** (administrators)", R.btn("New project")],
      ["Filter by status and company", R.css('[aria-label="Status"]')],
      ["Edit or delete the project", R.btn("Edit Website Relaunch")],
      ["Status, priority and overdue tasks", T("active", false)],
      ["Progress: closed tasks out of all tasks", T(/tasks closed/)],
      ["Four views", R.role("tab", "Cards")],
      [
        "**Details** opens dates, money, people and description",
        (p) => card("Annual Audit")(p).getByRole("button", { name: /^Details/ }),
      ],
      [
        "**Tasks** opens the project's task list",
        (p) => card("Website Relaunch")(p).getByRole("link", { name: "Tasks" }),
      ],
    ],
  });
  db("m-db-project-form", "The project form", {
    vp: [1440, 1000],
    prep: chain(page("/projects", "Website Relaunch"), click(R.btn("Edit Website Relaunch"))),
    callouts: [
      ["The project belongs to one **company**", lab("Company")],
      ["Who runs it and who oversees it", lab("Project manager")],
      [
        "**Work out progress from tasks**: switch off to type a percentage",
        lab("Work out progress from tasks"),
      ],
      ["Tick the **project team**", lab("Project team")],
    ],
  });
  db("m-db-repeating", "Repeating tasks", {
    prep: page("/repeating", "Send weekly sales report"),
    callouts: [
      [
        "Add a **Repeating task**",
        (p) => p.getByRole("button", { name: "Repeating task", exact: true }),
      ],
      ["How often it repeats", T("Repeats")],
      ["**Next due**: the task appears by itself for this date", T("Next due")],
      ["Switch it off to pause it", (p) => p.getByRole("switch", { name: /Send weekly/ })],
      ["Change or delete it", R.btn("Edit Send weekly sales report")],
    ],
  });
  db("m-db-repeat-form", "The repeating task form", {
    vp: [1440, 1000],
    prep: chain(
      page("/repeating", "Send weekly sales report"),
      click(R.btn("Edit Send weekly sales report")),
    ),
    callouts: [
      ["Daily, weekly or monthly, and every how many", lab("Repeats")],
      ["For weekly tasks, the days", lab("On")],
      ["The first due date, and when to stop", lab("First due date")],
      ["Make the task a few days before it is due", lab("Create the task this many days early")],
    ],
  });
  const openPlan = async (p) => {
    await p
      .getByRole("region", { name: "Planning" })
      .getByRole("button", { name: /^Planning/i })
      .click();
    await settle(p, 500);
  };
  db("m-db-plan-form", "The plan of a task", {
    vp: [1440, 1040],
    prep: chain(task("Redesign homepage"), openPlan, async (p) => {
      await p.getByRole("button", { name: "Edit plan" }).click();
      await p.getByLabel("Estimated hours").waitFor();
      await settle(p, 900);
    }),
    callouts: [
      ["Your own target days", (p) => dlg(p).last().getByText("Planned finish")],
      ["Hours you expect", (p) => dlg(p).last().getByLabel("Estimated hours")],
      ["Or let the subtasks decide the progress", (p) => dlg(p).last().getByRole("switch")],
      [
        "Tasks that must finish first",
        (p) => dlg(p).last().getByRole("combobox", { name: "Depends on" }),
      ],
      ["**Risk** and why", (p) => dlg(p).last().getByLabel("Risk note")],
      ["The result that counts as finished", (p) => dlg(p).last().getByLabel("Done when")],
    ],
  });
  db("m-db-planning", "Planning (opened) and Files in the task details", {
    vp: [1440, 1760],
    clip: { x: 860, y: 790, width: 580, height: 900 },
    prep: chain(task("Redesign homepage"), openPlan),
    callouts: [
      [
        "Click the line to open or close **Planning**; it sums up the plan",
        (p) => p.getByTestId("plan-summary"),
      ],
      ["**Log time**", (p) => reg("Planning")(p).getByRole("button", { name: "Log time" })],
      ["**Edit plan**", (p) => reg("Planning")(p).getByRole("button", { name: "Edit plan" })],
      [
        "Planned and actual days, hours and mark",
        (p) => reg("Planning")(p).getByText("Planned start"),
      ],
      ["What it waits for", (p) => reg("Planning")(p).getByText("Depends on")],
      ["Hours and mark of each subtask", (p) => reg("Planning")(p).getByText("Wireframes")],
      [
        "**Files**: add photos, PDFs, Excel and more",
        (p) => reg("Files")(p).getByRole("button", { name: "Add files" }),
      ],
      ["Click a file to open it", (p) => reg("Files")(p).getByText("Homepage sketch.pdf")],
    ],
  });
  const person = (name) =>
    chain(page("/people", "Marketing"), async (p) => {
      await p.getByRole("link", { name: "Edit " + name }).click();
      await dlg(p).getByRole("group", { name: "Companies and projects" }).waitFor();
      await settle(p, 900);
    });
  db("m-db-people", "Team, People", {
    vp: [1440, 1000],
    prep: page("/people", "Marketing"),
    callouts: [
      ["People, Departments and My groups", (p) => p.getByText("My groups")],
      [
        "Opens the person's form in Settings (administrators)",
        (p) => p.getByRole("link", { name: "Edit Maya Chen" }),
      ],
      ["**Team member** adds a person", (p) => p.getByRole("link", { name: "Team member" })],
    ],
  });
  db("m-db-member", "One form for each team member", {
    vp: [1440, 1000],
    prep: person("Ravi Patel"),
    callouts: [
      [
        "The **role** is the job title",
        (p) => dlg(p).getByRole("combobox", { name: "Role", exact: true }),
      ],
      [
        "The **access level** decides what they may do (Super Users)",
        (p) => dlg(p).getByRole("combobox", { name: "Access level" }),
      ],
      [
        "Create a login or reset the password (Super Users)",
        (p) => dlg(p).getByRole("button", { name: /Reset password|Create login/ }),
      ],
      ["**Save**", (p) => dlg(p).getByRole("button", { name: "Save", exact: true })],
    ],
  });
  db("m-db-companies", "Companies: one card per company", {
    prep: page("/companies", "Contoso Services"),
    callouts: [
      ["**Company** adds one (administrators)", R.btn("Company", { exact: true })],
      ["Edit or delete the company", R.btn("Edit Northwind Trading")],
      ["Three views", R.role("tab", "Cards")],
      ["Click to **upload a picture**", R.btn("Upload picture of Northwind Trading")],
      [
        "Its projects, and its open, closed and overdue tasks",
        (p) => card("Northwind Trading")(p).getByText("overdue"),
      ],
      [
        "Open its **Projects**, **Tasks** or **Tree**",
        (p) => card("Northwind Trading")(p).getByRole("link", { name: "Projects" }),
      ],
    ],
  });
  db("m-db-login", "Create login", {
    vp: [1440, 900],
    clip: { x: 420, y: 250, width: 600, height: 400 },
    prep: chain(person("Daniel Ortiz"), async (p) => {
      await dlg(p).getByRole("button", { name: "Create login" }).click();
      await p.fill("#login-email", "daniel@northwind.example");
      await settle(p, 500);
    }),
    callouts: [
      ["The **email** this person will sign in with", R.css("#login-email")],
      ["**Create login** shows a temporary password, once", inDlg("Create login")],
    ],
  });
  db("m-db-permissions", "Companies, projects and pages for one person", {
    vp: [1440, 1000],
    prep: chain(person("Ravi Patel"), async (p) => {
      await dlg(p).getByRole("switch", { name: "Delete companies" }).scrollIntoViewIfNeeded();
      await settle(p, 400);
    }),
    callouts: [
      [
        "Switch a **company** off, and its projects go off too",
        (p) => dlg(p).getByRole("switch", { name: "Northwind Trading" }),
      ],
      [
        "Or switch off one **project**",
        (p) => dlg(p).getByRole("switch", { name: "Annual Audit" }),
      ],
      [
        "Switch off a **page** this person does not need",
        (p) => dlg(p).getByRole("switch", { name: "Generate Reports", exact: true }),
      ],
      ["Extra **delete rights**", (p) => dlg(p).getByRole("switch", { name: "Delete projects" })],
    ],
  });
  db("m-db-time", "Time", {
    prep: page("/time", "Second layout"),
    callouts: [
      ["**Log time**", R.btn("Log time")],
      ["Dates, and (managers) one person or everyone", R.css('[aria-label="Person"]')],
      ["Totals for these dates", T("Total", false)],
      ["Click a task to open it", (p) => p.locator("td a").first()],
      ["Change or delete an entry", R.btn("Edit time entry")],
      ["**Excel** saves the list", R.btn("Excel")],
    ],
  });
  db("m-db-attendance", "Attendance for one day", {
    prep: page("/attendance", "Maya Chen"),
    callouts: [
      ["**Day** or **Month**", (p) => p.getByText("Month", { exact: true })],
      ["Choose the date", R.css('[aria-label="Date"]')],
      ["Show only one of your groups", R.css('[aria-label="Group"]')],
      ["Mark a person", R.css('[aria-label="Attendance for Daniel Ortiz"]')],
      [
        "**Mark the rest present** fills in everyone not marked yet",
        R.btn("Mark the rest present"),
      ],
    ],
  });
  db("m-db-attendance-month", "Attendance for a month", {
    prep: chain(
      page("/attendance", "Maya Chen"),
      click((p) => p.getByText("Month", { exact: true })),
    ),
    callouts: [
      ["Days of each kind per person", T("Present")],
      ["**Excel** saves the month", R.btn("Excel")],
    ],
  });
  db("m-db-evaluations", "Evaluations", {
    prep: page("/evaluations", "Ravi Patel"),
    callouts: [
      ["**New evaluation**", R.btn("New evaluation")],
      [
        "**Templates**: what is rated and how much it counts (administrators)",
        (p) => p.getByText("Templates", { exact: true }),
      ],
      ["Click a name to open the evaluation", R.btn("Maya Chen")],
      ["Score out of 100 and grade", T("Score")],
      ["Draft, submitted or acknowledged", T("Status")],
    ],
  });
  db("m-db-evaluation", "One evaluation, being filled in", {
    vp: [1440, 1390],
    clip: { x: 850, y: 0, width: 590, height: 1390 },
    prep: chain(page("/evaluations", "Ravi Patel"), click(R.btn("Maya Chen"))),
    callouts: [
      ["Ratings score, task score, final score and grade", lab("Ratings")],
      ["How the final score is worked out", (p) => dlg(p).getByText(/^Final = /)],
      [
        "Rate each criterion **1 to 5**; it saves as you click",
        (p) => dlg(p).getByRole("group").first(),
      ],
      [
        "Your words: strengths, areas to improve, action plan",
        (p) => dlg(p).getByText("Strengths"),
      ],
      ["**Submit to employee** when every criterion is rated", inDlg("Submit to employee")],
    ],
  });
  db("m-db-templates", "Evaluation templates", {
    prep: chain(
      page("/evaluations", "Ravi Patel"),
      click((p) => p.getByText("Templates", { exact: true })),
    ),
    callouts: [
      ["**New template**", R.btn("New template")],
      ["The weights should add up to 100%", T(/Weights add up/)],
      ["Add a **Criterion**", R.btn("Criterion")],
    ],
  });
  db("m-db-reports", "Generate Reports", {
    prep: chain(page("/report-desk", "Website relaunch: week 51"), async (p) => {
      await p.getByRole("button", { name: "Action for Website relaunch: week 51" }).click();
      await settle(p, 400);
    }),
    callouts: [
      ["**New report**", (p) => p.getByText("New report")],
      ["**With me**: reports that wait for you", T(/^With me/)],
      ["Who has it now, and since when", T("With")],
      ["Choose **Read**, **Forwarded** or **Updated**", (p) => p.getByRole("menuitem").first()],
    ],
  });
  db("m-db-report-form", "Writing a report", {
    vp: [1440, 1080],
    prep: chain(
      page("/report-desk", "Website relaunch: week 51"),
      click(R.btn("New report")),
      async (p) => {
        const d = p.getByRole("dialog");
        await d.getByLabel(/^Title/).fill("Sales visit: Contoso");
        await d.getByLabel("Summary").fill("Two meetings held. The offer is accepted.");
        await settle(p, 500);
      },
    ),
    callouts: [
      [
        "The **reviewer** has to act on it",
        (p) => dlg(p).getByRole("combobox", { name: "Reviewer" }),
      ],
      ["People who should know about it", (p) => dlg(p).getByText("Informed to")],
      ["**Save Draft**: only you see it", inDlg("Save Draft")],
      ["**Save** sends it", (p) => dlg(p).getByRole("button", { name: "Save", exact: true })],
    ],
  });
  db("m-db-report", "A report that is with you", {
    clip: { x: 850, y: 0, width: 590, height: 800 },
    prep: chain(
      page("/report-desk", "Website relaunch: week 51"),
      click((p) => p.getByRole("button", { name: "Website relaunch: week 51", exact: true })),
    ),
    callouts: [
      ["Who has it", (p) => dlg(p).getByText(/^With/).first()],
      ["Who is informed; a tick means seen", (p) => dlg(p).getByText("Informed", { exact: true })],
      ["**Read** closes the loop", (p) => dlg(p).getByRole("button", { name: /^Read/ })],
      ["**Forward**, **Update**, **Approve**, **Send back** or **Reroute**", inDlg("Forward")],
      ["Add remarks", (p) => dlg(p).getByRole("textbox", { name: "Remarks" })],
      ["**History**: who did what, and when", (p) => dlg(p).getByText("History")],
    ],
  });
  db("m-db-refresh", "Setup, Refresh Time Settings", {
    vp: [1440, 1160],
    prep: async (p) => {
      await p.goto(p.__base + "/settings?section=refresh", { waitUntil: "networkidle" });
      await p.getByText("Code storage").waitFor();
      await settle(p, 1500);
    },
    callouts: [
      [
        "How often screens refresh, for everyone",
        (p) => p.getByRole("radio", { name: /30 seconds/ }),
      ],
      ["Used, limit and percentage", (p) => p.locator('[data-quota="database"]')],
      ["Opens the number the app can't read", (p) => p.getByText("See it in Supabase")],
      ["**Change limits** when your plan changes", R.btn("Change limits")],
    ],
  });
  db("m-db-reviews", "Management reviews", {
    prep: page("/reviews", "Relaunch checkpoint"),
    callouts: [
      ["**New review**", R.btn("New review")],
      ["Status and score out of 100", (p) => card("Audit readiness")(p).getByText("61/100")],
      [
        "Objectives, findings and action items",
        (p) => card("Audit readiness")(p).getByText("Objectives"),
      ],
      ["The date of the next review", (p) => card("Audit readiness")(p).getByText(/^Next review/)],
    ],
  });
  db("m-db-planner", "The Planner: a small calendar beside your checklists", {
    vp: [1440, 800],
    prep: page("/planner", "Morning start"),
    callouts: [
      [
        "**Planner**, **Calendar** and **Checklists** tabs",
        (p) => p.getByRole("link", { name: "Planner", exact: true }),
      ],
      ["**Month**, **Week** or **Day**", R.role("tab", "Month")],
      ["Tasks on their due dates", (p) => p.locator('a[title^="T-"]').first()],
      ["**New list**", R.btn("New list")],
      ["Tick items here too", (p) => p.getByRole("checkbox").first()],
    ],
  });
  db("m-db-checklists", "My checklists", {
    prep: page("/checklists", "Morning start"),
    callouts: [
      ["**New list**", R.btn("New list")],
      [
        "How often it repeats, and how much is done",
        (p) => card("Morning start")(p).getByText(/of 3 done/),
      ],
      ["Tick an item", (p) => card("Morning start")(p).getByRole("checkbox").first()],
      ["Type an item and press **Enter**", (p) => card("Morning start")(p).getByRole("textbox")],
      [
        "Clear the ticks yourself",
        (p) => card("Morning start")(p).getByRole("button", { name: "Clear ticks" }),
      ],
    ],
  });
  const record = async (p) => {
    await p.getByRole("button", { name: "Record", exact: true }).click();
    await p.waitForTimeout(3300);
    await p.getByRole("button", { name: "Stop" }).click();
    await p.getByRole("combobox", { name: "Send to" }).waitFor();
    await settle(p, 500);
  };
  db("m-db-voice", "Voice", {
    vp: [1440, 1100],
    prep: page("/voice", "Audit papers"),
    callouts: [
      ["**Record** a message (up to 5 minutes)", R.btn("Record", { exact: true })],
      ["Plan and use of transcription", R.btn("Transcription plan and usage")],
      ["Who has heard it", T("Who has heard it")],
      [
        "The Gemini model, and how close the team is to Google's limits",
        R.css('[aria-label="Gemini limits"]'),
      ],
      ["**Transcribe** writes the message down", R.btn("Transcribe")],
      ["**Send to more** sends the same recording to other people", R.btn("Send to more")],
      ["**Converted to Task**, with the task's number", T(/^Converted to Task/)],
    ],
  });
  db("m-db-voice-send", "Choosing who gets a voice message", {
    vp: [1440, 900],
    prep: chain(page("/voice", "Audit papers"), record, async (p) => {
      await p.getByRole("combobox", { name: "Send to" }).click();
      for (const n of ["Maya Chen", "Daniel Ortiz"])
        await p.getByRole("option", { name: n }).click();
      await settle(p, 400);
    }),
    callouts: [
      ["Listen before you send", R.css("section audio")],
      [
        "Tick people one by one, or **All team**",
        (p) => p.getByRole("option", { name: /All team/ }),
      ],
      ["What it is about", R.css('[aria-label="What is it about?"]')],
      ["The button shows how many people will get it", R.btn(/^Send to \d/)],
    ],
  });
  db("m-db-voice-style", "Transcribe: choosing how the text is written", {
    vp: [1440, 900],
    clip: { x: 420, y: 170, width: 600, height: 560 },
    prep: chain(page("/voice", "Audit papers"), click(R.btn("Transcribe"))),
    callouts: [
      ["**Mix**, **Roman Urdu** or **English**", (p) => dlg(p).getByRole("radiogroup")],
      [
        "What happens to the recording, and how many you have left today",
        (p) => dlg(p).getByText(/^The recording is sent/),
      ],
      ["**Transcribe**", inDlg("Transcribe")],
    ],
  });
  db("m-db-voice-text", "The transcribed text and the suggested tasks", {
    vp: [1440, 1000],
    prep: chain(page("/voice", "Audit papers"), async (p) => {
      const li = card("Audit papers")(p);
      await li.getByText("English", { exact: true }).click();
      await li.scrollIntoViewIfNeeded();
      await settle(p, 400);
    }),
    callouts: [
      [
        "Switch between the three styles",
        (p) => card("Audit papers")(p).getByText("Roman Urdu", { exact: true }),
      ],
      ["Correct the text here", R.css('[aria-label="Transcribed text"]')],
      [
        "Make one task from the whole text",
        (p) => card("Audit papers")(p).getByRole("button", { name: "Make another task" }),
      ],
      ["Tasks heard in the message, with person and date", R.css('[aria-label="Suggested tasks"]')],
      [
        "Make a task from one of them",
        (p) =>
          p.locator('[aria-label="Suggested tasks"]').getByRole("button", { name: "Make task" }),
      ],
    ],
  });
  db("m-db-voice-ai", "Settings, Voice & AI", {
    vp: [1440, 1560],
    prep: settingsTab("Voice & AI", (p) => p.getByText("Team, this month").waitFor()),
    callouts: [
      ["The plan, and whether the service is ready", T("Gemini Free")],
      ["Use today and this month", T("Team, today")],
      [
        "Each Gemini model: what was used, and Google's limits",
        R.css('[aria-label="Gemini models and limits"]'),
      ],
      ["**Set limits** (Super Users)", R.btn("Set limits for Gemini 3.8 Flash")],
      ["What differs between Free and Paid", T("Free and paid")],
      [
        "Switch on only after Google shows billing as active",
        R.css('[aria-label="Paid plan is active"]'),
      ],
      ["How many each person may transcribe a day", (p) => p.getByRole("spinbutton")],
      ["Use by person (administrators)", T("By person, this month")],
    ],
  });
  db("m-db-bell", "Notifications", {
    clip: { x: 860, y: 0, width: 580, height: 430 },
    prep: chain(page("/projects", "Website Relaunch"), click(R.btn(/^Notifications/))),
    callouts: [
      ["The bell, with the number of unread notifications", R.btn(/^Notifications/)],
      ["**Mark all read**", R.btn("Mark all read")],
      ["Click a notification to open what it is about", T("Report submitted")],
    ],
  });
  db("m-db-events", "Events above the calendar", {
    vp: [1440, 1060],
    prep: page("/calendar", "Relaunch review meeting"),
    callouts: [
      [
        "Add an **Event**",
        (p) => reg("Events")(p).getByRole("button", { name: "Event", exact: true }),
      ],
      [
        "Date, type, place and project",
        (p) => reg("Events")(p).getByText("Relaunch review meeting"),
      ],
      ["Edit or delete your own events", R.btn("Edit Relaunch review meeting")],
    ],
  });
  db("m-db-event-form", "The event form", {
    vp: [1440, 1000],
    prep: chain(
      page("/calendar", "Relaunch review meeting"),
      click(R.btn("Edit Relaunch review meeting")),
    ),
    callouts: [
      ["The day, and a last day if it is longer", lab("Date")],
      ["Meeting, deadline, milestone, review, training or other", lab("Type")],
      ["**Who can see it**", lab("Who can see it")],
      ["**Invite** people; each gets a notification", lab("Invite")],
    ],
  });
  db("m-db-quarantine", "Quarantine", {
    prep: page("/quarantine", "Vendor contract review"),
    callouts: [
      ["The frozen task", (p) => p.locator("td a").first()],
      ["Why, by whom and since when", T("Reason")],
      ["**Restore** unfreezes it", R.btn("Restore")],
    ],
  });
  db("m-db-credentials", "Settings, Setup, Credentials", {
    db: "user",
    prep: openSetup("credentials"),
    callouts: [
      [
        "**Setup** is there for everyone; a Member sees only Credentials",
        (p) => p.getByRole("tab", { name: "Setup" }),
      ],
      [
        "Click to open or fold **Credentials**",
        (p) => p.locator('[data-section="setup-credentials"] button').first(),
      ],
      ["**Change password**", (p) => p.getByRole("button", { name: "Change password" })],
      ["**App lock**: a PIN for this device", (p) => p.getByText(/^App lock/).first()],
    ],
  });
}
