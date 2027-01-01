/** Product version and release notes. Bump APP_VERSION with each release; build facts are injected at build time. */
export const APP_NAME = "The NSGC Nexus";
export const APP_VERSION = "3.6.0";
export const BUILD_TIME = typeof __BUILD_TIME__ === "string" ? __BUILD_TIME__ : "";
export const BUILD_SHA = typeof __BUILD_SHA__ === "string" ? __BUILD_SHA__ : "dev";
export const BUILD_NUMBER = typeof __BUILD_NUMBER__ === "string" ? __BUILD_NUMBER__ : "0";

export interface Release {
  version: string;
  /** only where known */
  date?: string;
  notes: string[];
}
export const RELEASES: Release[] = [
  {
    version: "3.6.0",
    date: "2027-01-02",
    notes: [
      "Open screens now show what others change by themselves, every 30 seconds; never while you type or have a form open",
      "Refresh Time Settings in Settings, Setup: a Super User chooses Off, 15 seconds, 30 seconds, 1 minute or 5 minutes for everyone",
      "Quota monitor for Super Users: how much of the free Supabase and GitHub plans is used, with a notification at 70% and 90%",
    ],
  },
  {
    version: "3.5.1",
    date: "2027-01-01",
    notes: [
      "The old sign-in screen with profile names no longer appears when the internet is slow: Nexus says it is connecting and keeps trying",
      "A short break in the connection no longer signs you out of the screen you are on",
    ],
  },
  {
    version: "3.5.0",
    date: "2027-01-01",
    notes: [
      "Written reports is now Generate Reports: choose a reviewer and the people to inform; the person who has a report selects Read, Forwarded or Updated in the list",
      "Save Draft, Save and Update: a saved report goes to the reviewer and the informed people, and an update tells everyone concerned",
      "Planning of a task opens and closes, with planned finish, actual start, estimated hours, dependencies, risk and a finish line; it says whether the task is on plan",
      "Repeating and Quarantine moved to the task's three-dot menu; the MJT Job ID shows only for tasks shifted to MJT",
    ],
  },
  {
    version: "3.4.0",
    date: "2026-12-31",
    notes: [
      "The Audit Log is now in Settings, Version & Build: a section that opens and closes, with filters for date, user and action",
      "On a phone the search and the filters share one row at the top, which stays in view as you scroll",
      "The side panel's menu is spread over about three quarters of its height",
    ],
  },
  {
    version: "3.3.0",
    date: "2026-12-31",
    notes: [
      "Upload a picture for a company: in the company form (Companies, and Settings, Setup) or by clicking the picture on its card",
      "The picture is made small automatically and also shows on the Dashboard's company cards",
    ],
  },
  {
    version: "3.2.0",
    date: "2026-12-31",
    notes: [
      "Everyone sees all tasks; only the task's owner, Managers and Admins change them",
      "My Projects / Tasks and Planner & Checks always show the signed-in person's own work",
      "One form for each team member in Settings, Setup, Team Members: profile, role, access level, login, companies, projects and pages",
      "Access levels: Super User, Admin, Manager, Member and Guest, given by a Super User. The role is only the job title",
      "Smaller company and project cards, with list, board, by-company and with-projects views",
    ],
  },
  {
    version: "3.1.1",
    date: "2026-12-30",
    notes: [
      "Tutorial: a new lesson on Companies and the Work Tree, and steps for the app menu, moving the tool bar, and the Dashboard and report cards",
    ],
  },
  {
    version: "3.1.0",
    date: "2026-12-30",
    notes: [
      "The cards of Reports, Charts & tables can be moved, resized and restyled, like the Dashboard cards",
      "Settings, Appearance, Dashboard and report cards has Edit and Reset buttons for both pages",
    ],
  },
  {
    version: "3.0.0",
    date: "2026-12-30",
    notes: [
      "The menu has a new order, and Categories starts closed",
      "Work Tree: companies, projects and tasks as a tree, a flow chart, by step, or on a timeline",
      "Companies has its own page with projects and task counts",
      "Quarantine opens from Projects; Repeating tasks and Voice from All Tasks; Activity History is a tab of Team; Written reports is a tab of Reports",
      "Projects and companies can be deleted once their tasks are deleted, and a new one shows in every list at once",
    ],
  },
  {
    version: "2.9.0",
    date: "2026-12-30",
    notes: [
      "Click the app icon and name for a menu with your name, Move tool bar, Dark mode, Full screen and Sign out",
      "These items left the panel, the bar and the phone's More menu, so the pages have more room",
    ],
  },
  {
    version: "2.8.0",
    date: "2026-12-30",
    notes: [
      "On a phone, a top bar on every screen shows the app icon and name on the left and your name on the right",
      "On a phone, the page title scrolls away under the bar while the search stays in reach",
    ],
  },
  {
    version: "2.7.2",
    date: "2026-12-30",
    notes: ["On a phone, the Team tabs and the buttons under a voice message each fit on one line"],
  },
  {
    version: "2.7.1",
    date: "2026-12-27",
    notes: ["Dark mode and Full screen sit side by side in the menu and in Settings, Appearance"],
  },
  {
    version: "2.7.0",
    date: "2026-12-27",
    notes: [
      "Dashboard: a card for every company and every running project, with open, in progress, closed and overdue tasks",
      "Planner & Checks: a small calendar and your checklists on one screen, or each on its own tab",
      "Team: people, attendance and evaluations under one menu item",
      "Menu: tighter spacing, and the full name on one line wherever the panel is docked",
      "Time has left the menu. Log time stays inside each task, and the hours open from a project's card",
    ],
  },
  {
    version: "2.6.0",
    date: "2026-12-27",
    notes: [
      "Voice: the Gemini model in use, with its requests and tokens per minute and requests per day",
      "Settings, Voice & AI: use of every model, and where a Super User types Google's limits",
    ],
  },
  {
    version: "2.5.0",
    date: "2026-12-27",
    notes: [
      "Settings, Setup, Credentials: change password and app lock together, open to everyone",
      "Three white themes: Pure White, White Raised and White Burgundy",
      "User Manual and Tutorial rewritten for every module, with new pictures and PDFs",
    ],
  },
  {
    version: "2.4.0",
    date: "2026-12-27",
    notes: [
      "Voice: send one recording to several people or the whole team, now or later, and see who has heard it",
      "Voice: transcribe in Mix, Roman Urdu or English, correct the text and turn it into a task",
      "Tags: Converted to Task on voice messages and Fed thru Voice on their tasks",
      "Settings, Voice & AI: plan, usage and daily limit, ready for Gemini Paid",
    ],
  },
  {
    version: "2.3.0",
    date: "2026-12-24",
    notes: [
      "Super Users can create logins and reset passwords on the Team page",
      "Everyone can change their own password in Settings, Appearance",
    ],
  },
  {
    version: "2.2.0",
    date: "2026-12-24",
    notes: [
      "Repeating tasks: daily, weekly or monthly, created by themselves for each due date",
      "Files on tasks: photos, PDFs, Excel and more, up to 20 MB each",
    ],
  },
  {
    version: "2.1.0",
    date: "2026-12-24",
    notes: [
      "Voice messages can be turned into English text and suggested tasks",
      "Reminders for due tasks and coming events, with device alerts and an unread count on the app icon",
      "Limit a person to certain projects, delete rights for projects and companies, and company details",
      "App lock: a PIN for this device, in Settings > Appearance",
    ],
  },
  {
    version: "2.0.0",
    date: "2026-12-24",
    notes: [
      "The NSGC PMS modules: full Projects, Team and departments, Time, Attendance, Evaluations, Written reports with approvals, Management reviews, My checklists, Voice and Quarantine",
      "Calendar events with invitations, a Planning section on every task, and a notification bell",
      "Module permissions per person, set by the Super User",
    ],
  },
  {
    version: "1.11.0",
    date: "2026-12-20",
    notes: [
      "Five more Login screens: Executive Navy, Aurora Glass, Bento Board, Team Spotlight and Guided Tour (ten in all)",
      "Scale and screen ratio for the Login screens: Fit to screen (100%) or Fit to scale, which fits the whole design to any window with no scrolling",
      "Full screen switch next to the Dark mode switch, in the navigation panel, Settings and on the sign-in screen",
    ],
  },
  {
    version: "1.10.0",
    date: "2026-12-20",
    notes: [
      "Five Login screens (Classic, Split Showcase, Dashboard Preview, Focus Night, Workflow Journey), each with the Nexus icon and every part of the app explained",
      "Choose one in Settings, Appearance, Login screen; it is used before sign-in on this device",
    ],
  },
  {
    version: "1.9.0",
    date: "2026-12-20",
    notes: [
      "User Manual and Tutorial in Settings: 18 manual chapters and 12 tutorials with annotated screenshots, diagrams, flowcharts and troubleshooting charts",
      "Every chapter, and each whole document, can be downloaded as a PDF",
    ],
  },
  {
    version: "1.8.0",
    date: "2026-12-20",
    notes: [
      "Projects: each belongs to a company and can be assigned to a team member; tasks can be linked to a project, which sets the company",
      "Subtasks on every task: any number, each with an assignee; assignees can add more; a task with subtasks is closed by the person it is assigned to",
      "My Tasks is now My Projects / Tasks and also lists projects and subtasks assigned to you",
      "Member cards on the dashboard also count projects led and open subtasks",
    ],
  },
  {
    version: "1.7.0",
    date: "2026-12-20",
    notes: [
      "Dashboard: a card for each team member with their task count and Open, In Progress and Closed numbers",
      "CEO, COO and Managing Director added as functional roles",
    ],
  },
  {
    version: "1.6.0",
    date: "2026-12-19",
    notes: [
      "Responsible To (a team member) replaces Responsibility Group; the dashboard ageing table follows it",
      "Default company is set on the companies themselves; Default Assignee removed, every team member can be assigned",
      "Appearance: live preview at the top, one section open at a time, six deep-colour light themes",
      "Filter fields have a bolder border and line up evenly on every page and screen size",
    ],
  },
  {
    version: "1.5.0",
    notes: [
      "App Control roles (Super User, Admin, Member, Guest) separate from functional roles; Director added, Admin removed from functional roles",
      "Floating, movable New Task window; visible Edit button on task details",
      "Navigation panel can dock left, right, top or bottom, and follows the theme",
      "Icon packs (Windows 11, macOS, Glass, Linux, Fedora, CentOS, Classic) and background colour palettes",
      "Settings reorganised: Setup tab, Access Control, Version & Build; collapsible Appearance sections",
      "Bulk delete and move to category in All Tasks",
    ],
  },
  {
    version: "1.4.0",
    notes: [
      "21 themes with dark mode switch; Customize moved into Settings",
      "Executive, Assistant Manager and Intern roles; task save error fixed",
    ],
  },
  {
    version: "1.3.0",
    notes: ["Movable, resizable dashboard cards with ten card styles"],
  },
  {
    version: "1.2.0",
    notes: [
      "Installable app (PWA), Nexus branding and app icon",
      "Connected to the Supabase database",
    ],
  },
  {
    version: "1.0.0",
    date: "2026-12-13",
    notes: [
      "Dashboard, tasks, categories, My Tasks, activity history, calendar, reports and Excel import",
    ],
  },
];
