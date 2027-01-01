import type { Chapter } from "./types";

/** Tutorials for the team and project modules. Joined in tutorial-chapters.ts. */
export const MODULE_TUTORIALS: Chapter[] = [
  {
    id: "protect-account",
    title: "Protect your account",
    summary: "Change your password and set a PIN for this device.",
    blocks: [
      {
        k: "steps",
        items: [
          {
            t: "Open **Settings, Setup, Credentials**",
            d: "Credentials is folded: click it to open. Everyone has it.",
            fig: "m-db-credentials",
          },
          {
            t: "Change your password",
            d: "Type the password you signed in with, then the new one twice (at least 8 characters), and click **Change password**.",
          },
          {
            t: "Turn on the app lock (optional)",
            d: "Type a PIN of 4 to 6 digits twice and click **Turn on**. Nexus now asks for it when it opens on this device and after five minutes away.",
          },
        ],
      },
      {
        k: "tip",
        t: "Forgot the PIN? Choose **Forgot PIN** on the lock screen and sign in with your password. Forgot the password? A Super User can reset it on the Team page.",
      },
    ],
  },
  {
    id: "add-person",
    title: "Add a person and create their login",
    summary: "From a new name to a colleague who can sign in.",
    audience: "Super Users",
    blocks: [
      {
        k: "flow",
        cap: "A new colleague",
        steps: [
          { t: "Add the person", d: "Settings, Setup, Team Members.", tone: "start" },
          { t: "Choose the access level", d: "In the same form." },
          { t: "Create login", d: "In the same form." },
          { t: "Switch off", d: "What they should not see." },
          { t: "Pass on the details", d: "Privately.", tone: "end" },
        ],
      },
      {
        k: "steps",
        items: [
          {
            t: "Add the person",
            d: "In **Settings, Setup, Team Members** press **Add team member**. Give a name, short code, role, access level and who they are responsible to, then **Save**.",
            fig: "t-setup-member",
          },
          {
            t: "Create the login",
            d: "The form stays open. Under **Access and login** press **Create login**. Type their email and press **Create login** again.",
            fig: "m-db-login",
          },
          {
            t: "Copy the sign-in details",
            d: "Press **Copy sign-in details** and send them privately. The password is shown only this once.",
          },
          {
            t: "Choose what they can open",
            d: "Everything is on. In the form, switch off the companies, projects and pages this person should not see.",
            fig: "m-db-permissions",
          },
        ],
      },
      {
        k: "note",
        t: "Ask the new colleague to change the password straight away: see *Protect your account*.",
      },
    ],
  },
  {
    id: "voice-to-task",
    title: "Send a voice message and turn it into a task",
    summary: "Speak instead of typing, in Urdu, English or both.",
    blocks: [
      {
        k: "flow",
        cap: "From speech to a task",
        steps: [
          { t: "Record", d: "Up to 5 minutes.", tone: "start" },
          { t: "Send", d: "To one, several or all." },
          { t: "Transcribe", d: "Mix, Roman Urdu or English." },
          { t: "Check the text", d: "Correct what was misheard.", tone: "warn" },
          { t: "Make task", d: "Managers and administrators.", tone: "end" },
        ],
      },
      {
        k: "steps",
        items: [
          {
            t: "Record your message",
            d: "Open **Voice**, press **Record**, speak, and press **Stop**.",
            fig: "m-db-voice",
          },
          {
            t: "Choose who gets it",
            d: "Tick people, or **All team**. Say what it is about and press **Send**.",
            fig: "m-db-voice-send",
          },
          {
            t: "Transcribe it",
            d: "Press **Transcribe** on the message and choose a style. Do not transcribe anything confidential on the free plan.",
            fig: "m-db-voice-style",
          },
          {
            t: "Correct the text and make the task",
            d: "Fix any wrong words. Press **Make task**, check the title, person and date in the New Task window, and save.",
            fig: "m-db-voice-text",
          },
        ],
      },
      {
        k: "tip",
        t: "Say the person's name and the day clearly, for example *Lena should find the missing vouchers by tomorrow*. Nexus then fills them in for you.",
      },
    ],
  },
  {
    id: "repeating-work",
    title: "Set up work that repeats",
    summary: "Let Nexus create the weekly report or monthly rent task.",
    audience: "Managers and administrators",
    blocks: [
      {
        k: "steps",
        items: [
          {
            t: "Open **All Tasks**, press **Repeating**, then **Repeating task**",
            d: "Or open a task you already have and choose **Repeating** in its three-dot menu.",
            fig: "m-db-repeating",
          },
          {
            t: "Say how often",
            d: "Choose daily, weekly or monthly, the days for a weekly task, and the first due date. Choose who it is for.",
            fig: "m-db-repeat-form",
          },
          {
            t: "Save",
            d: "The task appears by itself for each due date, or a few days earlier if you asked for that. Its owner gets a notification.",
          },
        ],
      },
      { k: "tip", t: "Going on holiday? Switch the repeating task off and on again later." },
    ],
  },
  {
    id: "daily-routine",
    title: "Time and attendance, day by day",
    summary: "Log your hours and mark who is present.",
    blocks: [
      {
        k: "steps",
        items: [
          {
            t: "Log your time",
            d: "Open the task, open **Planning** and press **Log time**. Give the date and the hours. Clicking the **Hours logged** number on a card in **Projects** opens all entries.",
            fig: "m-db-time",
          },
          {
            t: "Mark attendance (administrators)",
            d: "Open **Team, Attendance**. Mark the people who are away first, then press **Mark the rest present**.",
            fig: "m-db-attendance",
          },
          {
            t: "Check the month",
            d: "Choose **Month** for the totals and **Excel** to save them.",
            fig: "m-db-attendance-month",
          },
        ],
      },
      {
        k: "tip",
        t: "Make a private group in **Team, My groups** to see only your own people in Attendance.",
      },
    ],
  },
  {
    id: "report-approval",
    title: "Write a report and close the loop",
    summary: "Draft, save, and act on a report you receive.",
    blocks: [
      {
        k: "steps",
        items: [
          {
            t: "Write the report",
            d: "Open **Reports, Generate Reports** and press **New report**. Fill in the details, choose the **Reviewer** and tick the people to be **informed**. **Save Draft** keeps it for you alone.",
            fig: "m-db-report-form",
          },
          {
            t: "Send it",
            d: "Press **Save**. The reviewer and the informed people get a notification.",
          },
          {
            t: "Act on it (the reviewer)",
            d: "Under **With me**, choose in the **Action** list: **Read** closes the loop, **Forwarded** asks to whom, **Updated** opens the report so that you can change it.",
            fig: "m-db-reports",
          },
          {
            t: "Change it on its way",
            d: "The writer can press **Edit** and **Update** at any time until it is closed. Everyone concerned is told.",
          },
        ],
      },
      {
        k: "tree",
        cap: "Why can't I act on a report?",
        root: {
          ask: "Is your name in the **With** column?",
          yes: {
            ask: "Did you write it?",
            yes: {
              do: "It is a draft, saved, or sent back to you: press **Edit**, then **Save**.",
            },
            no: { do: "Use the **Action** list, or open the report for all buttons." },
          },
          no: {
            ask: "Is it closed or approved?",
            yes: { do: "The writer or a Super User can **Reopen** it." },
            no: {
              do: "Someone else has it. You can add remarks, or ask that person to forward it to you.",
            },
          },
        },
      },
    ],
  },
  {
    id: "plan-a-task",
    title: "Plan a task",
    summary: "Dates, hours, what it waits for, and whether it is on plan.",
    blocks: [
      {
        k: "steps",
        items: [
          {
            t: "Open Planning",
            d: "Open a task and click **Planning**. It is closed at first; its line says how the plan stands.",
            fig: "m-db-planning",
          },
          {
            t: "Fill in the plan",
            d: "Press **Edit plan**. Give the planned start and finish and the estimated hours. Choose the tasks it **depends on**, and write when it is done.",
            fig: "m-db-plan-form",
          },
          {
            t: "Keep it true",
            d: "**Log time** as you work. Type the progress, or let the subtasks work it out.",
          },
          {
            t: "Watch the line",
            d: "*Behind*, *Starts late*, *Over hours* or *Blocked* tells you what needs attention.",
          },
        ],
      },
      {
        k: "tree",
        cap: "The plan is off: what now?",
        root: {
          ask: "Does it say **Blocked**?",
          yes: {
            do: "Open Planning to see which task is still open, and speak to the person who has it.",
          },
          no: {
            ask: "Does it say **Over hours**?",
            yes: { do: "Correct the estimate, or ask for help. Say why in a progress update." },
            no: {
              do: "**Behind** or **Starts late**: update the progress if it is out of date; otherwise agree a new planned finish or due date.",
            },
          },
        },
      },
    ],
  },
  {
    id: "evaluate-someone",
    title: "Evaluate a team member",
    summary: "Start, rate, submit, and have it acknowledged.",
    audience: "Managers and administrators",
    blocks: [
      {
        k: "steps",
        items: [
          {
            t: "Start",
            d: "Open **Team, Evaluations** and press **New evaluation**. Choose the person, template and period.",
            fig: "m-db-evaluations",
          },
          {
            t: "Rate every criterion",
            d: "Click the new evaluation's name. Give 1 to 5 for each point, with a comment where it helps, and write the strengths, areas to improve and action plan. Everything saves as you go.",
            fig: "m-db-evaluation",
          },
          {
            t: "Submit to the employee",
            d: "They get a notification, read it, and press **Acknowledge**. After you submit it, it can no longer be changed.",
          },
        ],
      },
      {
        k: "note",
        t: "Is the person missing from the list? An administrator can make you their **evaluator** on the Team page.",
      },
    ],
  },
];
