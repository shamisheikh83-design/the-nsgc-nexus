import type { Chapter } from "./types";

/** User Manual chapters for the team and project modules (Projects, Team, Voice and so on). Joined in manual-chapters.ts. */
export const MODULE_CHAPTERS: Chapter[] = [
  {
    id: "projects",
    title: "Projects",
    summary: "Every project: progress, money, dates and team, as cards, a board or a list.",
    blocks: [
      {
        k: "p",
        t: "Each project is a small card with its status, priority and progress. **Details** opens the rest: manager, director, dates, hours logged, budget, client, description and team. Administrators add, change and delete projects; everyone else reads them.",
      },
      { k: "fig", id: "m-db-projects" },
      {
        k: "ul",
        items: [
          "Four views at the top: **Cards**, **By company**, **Board** (a column for each status) and **List** (a table with money and dates). Your choice is remembered in this browser.",
          "**Status**: planning, active, on hold, completed or cancelled. Completed and cancelled projects can no longer be chosen for new tasks.",
          "**Progress** is the share of the project's tasks that are closed. To type a percentage yourself, switch off **Work out progress from tasks**.",
          "**Hours logged** adds up the time people logged on the project. Click it to see the entries (see *Time and attendance*).",
          "**Spent** is typed in by an administrator. It turns red when it is more than the **Budget**.",
          "**Tasks** at the bottom of a card opens All Tasks for that project; **Tree** opens it in the Work Tree.",
        ],
      },
      { k: "h", t: "Adding or changing a project" },
      { k: "fig", id: "m-db-project-form" },
      {
        k: "note",
        t: "The same projects also appear in **Settings, Setup, Projects**, with only the name, company and lead. A project that has tasks cannot be deleted or moved to another company: delete or move its tasks first.",
      },
      {
        k: "tip",
        t: "A Super User can switch a project off for a person: see *Settings: Setup*, Team Members.",
      },
    ],
  },
  {
    id: "planning-files",
    title: "Repeating tasks, planning and files",
    summary: "Tasks that create themselves, planning details, and files on a task.",
    blocks: [
      { k: "h", t: "Repeating tasks (managers and administrators)" },
      {
        k: "p",
        t: "A repeating task makes a new task by itself for every due date: daily, weekly on the days you choose, or monthly. Open **All Tasks** and press **Repeating**, or choose **Repeating** in the three-dot menu of any task to use that task as the pattern.",
      },
      { k: "fig", id: "m-db-repeating" },
      { k: "fig", id: "m-db-repeat-form" },
      {
        k: "table",
        head: ["Field", "What it does"],
        rows: [
          ["Repeats, Every", "For example *weekly* and *2* means every second week."],
          ["On", "For weekly tasks: one or more days."],
          [
            "First due date, Stop after",
            "When it starts, and an optional last date. A monthly task that starts on the 31st falls on the last day of shorter months.",
          ],
          ["Create the task this many days early", "0 to 14 days before the due date."],
        ],
      },
      {
        k: "ul",
        items: [
          "Switch a repeating task **off** to pause it. Changing or deleting it does not touch tasks it already made.",
          "If a task could not be made, the reason is shown in red under its name, for example when the person is no longer active.",
        ],
      },
      { k: "h", t: "Planning on a task" },
      {
        k: "p",
        t: "Planning answers four questions: when will it be done, how much work is it, what could stop it, and are we on track? It is **closed at first**; its line sums it up, for example *45% · 8.5 of 24 hours · Behind*. Click it to open. The task's owner and managers change it with **Edit plan**.",
      },
      { k: "fig", id: "m-db-planning" },
      { k: "fig", id: "m-db-plan-form" },
      {
        k: "table",
        head: ["Field", "Purpose"],
        rows: [
          [
            "Planned start, Planned finish",
            "Your own target days; the finish is on or before the due date.",
          ],
          [
            "Actual start",
            "Filled in the first time the task becomes In Progress. You can correct it.",
          ],
          ["Estimated hours", "Compared with the hours logged, which turn red when they pass it."],
          [
            "Progress %",
            "Type it, or switch on **Work out progress from subtasks**: finished subtasks out of all.",
          ],
          [
            "Depends on",
            "Tasks that must finish first. While one is open the task shows *Blocked by T-012*, and Nexus asks before you start it.",
          ],
          ["Risk, Risk note", "Low, medium or high, and what could go wrong."],
          ["Done when", "The result that counts as finished."],
          [
            "Tags, Mark",
            "Tags group tasks; managers and administrators give a mark from 0 to 100.",
          ],
        ],
      },
      {
        k: "table",
        head: ["It says", "When"],
        rows: [
          ["On plan", "There is a plan and nothing below applies."],
          ["Starts late", "The planned start has passed and the task is still Not Started."],
          [
            "Behind",
            "The planned finish has passed, or progress is more than 15 points below an even pace.",
          ],
          ["Over hours", "More hours are logged than estimated."],
          ["Blocked", "A task it depends on is not finished."],
        ],
      },
      {
        k: "p",
        t: "**Log time** adds hours in your name, and the pencil beside a subtask sets its hours and mark. **Repeating** and **Quarantine** are in the task's three-dot menu.",
      },
      { k: "h", t: "Files on a task" },
      {
        k: "p",
        t: "**Add files** attaches photos, PDFs, Excel files and other documents, up to **20 MB each**. Everyone who can open the task can open its files. Pictures and PDFs open in a new tab; other files download. The person who added a file and managers can remove it.",
      },
    ],
  },
  {
    id: "team",
    title: "Team, companies and logins",
    summary: "People, companies, departments, private groups and logins.",
    blocks: [
      {
        k: "p",
        t: "**Team** in the menu has four tabs: **People & groups**, **Attendance**, **Evaluations** and **Activity History**. This chapter is about the first, which has three parts: **People**, **Departments** and **My groups**; and about **Companies**, which has its own place in the menu.",
      },
      { k: "fig", id: "m-db-people" },
      { k: "h", t: "People" },
      {
        k: "p",
        t: "A card shows role, department, access level, who the person is responsible to, evaluator, phone and skills. This page is for reading: the pencil (administrators) opens the person's form in **Settings, Setup, Team Members**, where everything about them is set.",
      },
      { k: "h", t: "Logins (Super Users)" },
      {
        k: "p",
        t: "In the person's form, **Create login** makes a login for someone who has none. **Reset password** gives a new temporary password to someone who forgot theirs; the old one stops working.",
      },
      { k: "fig", id: "m-db-login" },
      {
        k: "warn",
        t: "The temporary password is shown **only once**. Press **Copy sign-in details** and pass them on privately. The person should change the password in **Settings, Setup, Credentials**.",
      },
      { k: "h", t: "Companies, departments and groups" },
      { k: "fig", id: "m-db-companies" },
      {
        k: "ul",
        items: [
          "**Companies** (in the menu) has three views: **Cards**, **With projects** (each project and its progress) and **List**. Administrators set the name, short code, head and the head's title, colour, **picture** and description. The default company is chosen in **Settings, Setup, Companies**.",
          "**Company picture**: press **Upload picture** in the form, or click the picture on the card. Any JPG, PNG or WebP up to 20 MB works; Nexus makes it small. **Remove picture** in the form brings the plain icon back. The picture also shows on the Dashboard.",
          "To delete a company, first delete or move its **tasks**, then its **projects**. The default company cannot be deleted.",
          "**Departments**: a name and a colour. The colour shows on the edge of each person's card.",
          "**My groups** are private to you. Use them to filter Attendance.",
        ],
      },
    ],
  },
  {
    id: "time-attendance",
    title: "Time and attendance",
    summary: "Hours worked on tasks and projects, and who was present each day.",
    blocks: [
      { k: "h", t: "Time" },
      {
        k: "p",
        t: "**Log time** records a date, hours and notes for a task, or for a project when there is no task. You see your own hours; managers and administrators see everyone's. Administrators can also log and correct time for other people.",
      },
      {
        k: "p",
        t: "Time is not in the menu. Open a task, open **Planning** and press **Log time**. To see, correct or export the entries, click the **Hours logged** number on a card in **Projects**.",
      },
      { k: "fig", id: "m-db-time" },
      {
        k: "note",
        t: "Time cannot be logged for a future date, and one person cannot have more than 24 hours on one day.",
      },
      { k: "h", t: "Attendance" },
      {
        k: "p",
        t: "Open **Team, Attendance**. Administrators mark each day: **Present, WFH** (working from home)**, Half day, Leave, Annual leave, Sick** or **Off**. Managers can read everyone's attendance; other people see only their own.",
      },
      { k: "fig", id: "m-db-attendance" },
      {
        k: "p",
        t: "**Mark the rest present** fills in only the people who are not marked yet. **Month** adds up the days of each kind, and **Excel** saves them.",
      },
      { k: "fig", id: "m-db-attendance-month" },
      {
        k: "tip",
        t: "Someone is missing from the list? Check **Include in attendance** on their profile (Team, pencil).",
      },
    ],
  },
  {
    id: "evaluations",
    title: "Evaluations",
    summary: "Rate a person's work for a period, with a score from their tasks.",
    blocks: [
      {
        k: "flow",
        cap: "The life of an evaluation",
        steps: [
          { t: "Start", d: "Person, template and period.", tone: "start" },
          { t: "Rate", d: "1 to 5 for every criterion." },
          { t: "Submit", d: "The person is notified and can read it." },
          { t: "Acknowledge", d: "The person confirms, with a comment.", tone: "end" },
        ],
      },
      {
        k: "p",
        t: "Open **Team, Evaluations**. Administrators can evaluate anyone but themselves. Managers can evaluate the people whose **evaluator** they are, or who are **responsible to** them. A person sees their own evaluation only after it is submitted.",
      },
      { k: "fig", id: "m-db-evaluations" },
      { k: "fig", id: "m-db-evaluation" },
      { k: "h", t: "How the score is worked out" },
      {
        k: "p",
        t: "**Final = ratings part + tasks part.** You choose the weight of the task score when you start (40% by default). The task score looks at tasks due in the period: closed on time 100, closed late 50, overdue 0. If no tasks were due, only the ratings count.",
      },
      {
        k: "table",
        head: ["Final score", "Grade"],
        rows: [
          ["90 and above", "A+"],
          ["80 to 89", "A"],
          ["70 to 79", "B"],
          ["60 to 69", "C"],
          ["50 to 59", "D"],
          ["Below 50", "E"],
        ],
      },
      { k: "h", t: "Templates (administrators)" },
      {
        k: "p",
        t: "A template lists what is rated and how much each point counts. The weights should add up to 100%; the total turns amber when they do not. Changing a template does not change evaluations already started.",
      },
      { k: "fig", id: "m-db-templates" },
    ],
  },
  {
    id: "written-reports",
    title: "Generate Reports and management reviews",
    summary: "Reports that people write, send, forward and close, and review meetings.",
    blocks: [
      {
        k: "note",
        t: "**Reports** in the menu has two tabs. **Charts & tables** are made from your tasks. **Generate Reports** is for reports that people write themselves and send to each other.",
      },
      { k: "h", t: "Generate Reports" },
      { k: "fig", id: "m-db-reports" },
      {
        k: "flow",
        cap: "How a report moves",
        steps: [
          { t: "Draft", d: "Only the writer sees it.", tone: "start" },
          { t: "Save", d: "It goes to the reviewer and the informed people." },
          { t: "Forwarded or Updated", d: "As often as needed.", tone: "warn" },
          { t: "Read", d: "The loop is closed; the writer is told.", tone: "end" },
        ],
      },
      { k: "h", t: "Writing a report" },
      { k: "fig", id: "m-db-report-form" },
      {
        k: "ul",
        items: [
          "**Reviewer** is one person, who has to act on the report. **Informed to** are people who should know about it.",
          "People marked *no login* cannot sign in yet, so they would not see it. Guests cannot be chosen.",
        ],
      },
      {
        k: "table",
        head: ["Button", "What it does"],
        rows: [
          ["Save Draft", "Keeps a new report for you alone."],
          [
            "Save",
            "Sends it to the reviewer and the informed people. Without a reviewer it is saved, and nobody has to act.",
          ],
          [
            "Update",
            "Changes an existing report. If it was sent, everyone concerned is told; if not, it stays a draft or a saved report.",
          ],
        ],
      },
      { k: "h", t: "When a report is with you" },
      {
        k: "p",
        t: "**With me** shows the reports that wait for you. Choose in the **Action** list, or open the report.",
      },
      {
        k: "table",
        head: ["Choice", "What happens"],
        rows: [
          [
            "Read (close the loop)",
            "With remarks if you like. The report is closed and the writer is told.",
          ],
          ["Forwarded", "Asks to whom. That person has the report from now on."],
          ["Updated", "Opens the report so that you can change it and add remarks."],
          ["Approve", "In the report itself: closes it as approved."],
          ["Send back", "To the writer, who changes it and saves it again. A note is required."],
          ["Reroute", "Like Forward, when it came to the wrong person."],
        ],
      },
      { k: "fig", id: "m-db-report" },
      {
        k: "ul",
        items: [
          "Only the person who has the report can act on it. An administrator can **Reroute** it when that person is away.",
          "Informed people press **Mark as seen** and can add remarks; a tick beside the name shows who has seen it.",
          "The list shows who has each report and since when. **History** keeps every step: who, when, to whom and the remarks.",
          "A closed report cannot be changed. The writer or a Super User can **Reopen** it.",
          "Managers can read every report except drafts.",
        ],
      },
      { k: "h", t: "Management reviews (managers and administrators)" },
      {
        k: "p",
        t: "A record of a review meeting: date, project, reviewer, status, score, **objectives, findings** and **action items**, and the date of the next review.",
      },
      { k: "fig", id: "m-db-reviews" },
    ],
  },
  {
    id: "voice",
    title: "Voice",
    summary: "Record a message, send it to people, turn it into text and make a task.",
    blocks: [
      {
        k: "p",
        t: "Record up to **5 minutes**, then keep it as your own note or send it to one person, several people or the whole team. Only the sender and the people it was sent to can play a message.",
      },
      { k: "fig", id: "m-db-voice" },
      { k: "h", t: "Recording and sending" },
      {
        k: "p",
        t: "Press **Record** (allow the microphone the first time), then **Stop**. Listen, choose who gets it, say what it is about and press **Send**. With nobody chosen, **Save** keeps it as your own note.",
      },
      { k: "fig", id: "m-db-voice-send" },
      {
        k: "ul",
        items: [
          "**Who has heard it** lists each person and when they played it.",
          "**Send to more** sends the same recording to other people later.",
          "The bin removes a message from **your** list only.",
        ],
      },
      { k: "h", t: "Turning a message into text" },
      {
        k: "p",
        t: "**Transcribe** writes the message down in three styles: **Mix** (as spoken), **Roman Urdu** and **English**. You can switch between them afterwards without transcribing again.",
      },
      { k: "fig", id: "m-db-voice-style" },
      {
        k: "warn",
        t: "The recording is sent to Google Gemini to be written down. On the free plan Google may use it to improve its products and its staff may review it, so **do not transcribe anything confidential**.",
      },
      { k: "h", t: "Making a task from the text (managers and administrators)" },
      { k: "fig", id: "m-db-voice-text" },
      {
        k: "ul",
        items: [
          "**Make task** opens the New Task window with the title, details, person and date that were heard. Check them, then save.",
          "When several tasks were heard, each has its own **Make task** button.",
          "The message gets a green **Converted to Task** tag with the task's number, and the task gets a purple **Fed thru Voice** tag.",
          "**Task** beside a message that has no text yet opens an empty New Task window and links the two.",
        ],
      },
      {
        k: "note",
        t: "The text is written by AI and can be wrong. Read it before you use it.",
      },
      { k: "h", t: "Google's limits" },
      {
        k: "p",
        t: "Under the recorder you see the **Gemini model** that wrote the last message, with the **requests per minute (RPM)**, **tokens per minute (TPM)** and **requests per day (RPD)** used by the whole team. A count turns amber at 80% of its limit and red when the limit is reached. The numbers refresh every 15 seconds.",
      },
    ],
  },
  {
    id: "notifications",
    title: "Notifications and reminders",
    summary: "The bell, alerts on your device and what sends a notification.",
    blocks: [
      {
        k: "p",
        t: "The **bell** at the top right shows how many notifications you have not read. Click one to open what it is about.",
      },
      { k: "fig", id: "m-db-bell" },
      {
        k: "table",
        head: ["You are told when", "Who"],
        rows: [
          ["A task or subtask is assigned to you", "The person it is assigned to"],
          ["Your task is due tomorrow, due today or overdue", "The person it is assigned to"],
          ["You are invited to an event, and shortly before it", "The people invited"],
          ["Someone sends you a voice message", "The people it was sent to"],
          ["A report is submitted, forwarded, sent back or approved", "The reviewer or the author"],
          ["An evaluation is submitted or acknowledged", "The person or the evaluator"],
        ],
      },
      { k: "p", t: "You are not notified about things you do yourself." },
      { k: "h", t: "Alerts on your device" },
      {
        k: "p",
        t: "Open the bell and press **Turn on device alerts** once on each device. New notifications then show like other apps' alerts while Nexus is open in the background. The installed app also shows the unread number on its icon where the device supports it.",
      },
      {
        k: "note",
        t: "When Nexus is completely closed no alerts arrive. They are waiting in the bell when you open it.",
      },
    ],
  },
  {
    id: "checklists-quarantine",
    title: "Checklists and quarantine",
    summary: "Private lists for your routines, and freezing a task.",
    blocks: [
      { k: "h", t: "My checklists" },
      {
        k: "p",
        t: "Open **Planner & Checks**. These are lists that **only you** can see, for the things you do again and again. **Daily**, **weekly** and **monthly** lists clear their ticks by themselves when a new period starts; **personal** and **routine** lists keep them until you clear them.",
      },
      { k: "fig", id: "m-db-checklists" },
      { k: "h", t: "Quarantine (administrators)" },
      {
        k: "p",
        t: "Quarantine **freezes** a task: nobody can change it, add files or complete it until an administrator restores it. Open the task, choose **Quarantine** in its three-dot menu and give a reason.",
      },
      {
        k: "p",
        t: "To see and restore frozen tasks, open **Projects** and press **Quarantine**.",
      },
      { k: "fig", id: "m-db-quarantine" },
      {
        k: "tip",
        t: "Use it for a task in dispute or waiting for legal advice, when even a small change would cause trouble.",
      },
    ],
  },
];

/** Settings, Voice & AI: sits with the other Settings chapters. */
export const VOICE_AI_CHAPTER: Chapter = {
  id: "voice-ai",
  title: "Settings: Voice & AI",
  summary: "The transcription plan, how much is used and the daily limit.",
  blocks: [
    {
      k: "p",
      t: "Everyone can see the plan and the use. Only a **Super User** can change them. The three dots on the Voice page show the same numbers in short.",
    },
    { k: "fig", id: "m-db-voice-ai" },
    {
      k: "table",
      head: ["", "Gemini Free", "Gemini Paid"],
      rows: [
        ["Features in Nexus", "All", "All"],
        ["Google's daily limit", "Low, shared by the team", "Much higher"],
        ["Used to improve Google's products", "Yes", "No"],
        ["Cost", "None", "Billed by Google for use"],
      ],
    },
    { k: "h", t: "Gemini models and limits" },
    {
      k: "p",
      t: "If a model is busy or at its limit, Nexus tries the next one by itself. Each model has its own limits: **requests per minute (RPM)**, **tokens per minute (TPM)** and **requests per day (RPD)**.",
    },
    {
      k: "ol",
      items: [
        "Google does not give its limits to apps, so a Super User opens **Google AI Studio** and looks up the rate limits of the key's project.",
        "In Nexus the Super User presses **Set limits** beside the same model, types the three numbers and presses **Save limits**. A blank field shows as *limit not set*.",
        "Do this again after moving to the paid plan, because Google then gives higher limits.",
      ],
    },
    {
      k: "note",
      t: "Only use in this app is counted. If the same Google project is used elsewhere, Google's own count is higher. Google's day starts at midnight in California.",
    },
    { k: "h", t: "Moving to the paid plan" },
    {
      k: "ol",
      items: [
        "Turn on billing for your Gemini key at Google: **Get Gemini Paid** opens the page.",
        "Wait until Google shows billing as active. The same key keeps working.",
        "A Super User switches on **Paid plan is active at Google**.",
      ],
    },
    {
      k: "warn",
      t: "The switch does not buy anything. Turn it on only when billing is active at Google, because it tells your team that recordings are no longer used by Google.",
    },
    {
      k: "p",
      t: "**Transcriptions per person, per day** (10 to start with) stops one person from using up Google's daily limit. Recordings and text are stored in your database in Singapore; Google does not promise which country it processes them in.",
    },
  ],
};
