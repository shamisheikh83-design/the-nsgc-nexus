import { MODULE_CHAPTERS, VOICE_AI_CHAPTER } from "./module-chapters";
import type { Chapter } from "./types";

/**
 * The User Manual: a reference for every page, tab, window and function.
 * Screenshot ids (`m-…`) are produced by `bun run manual:shots`; numbers on the screenshots match the legends.
 */
export const MANUAL: Chapter[] = [
  {
    id: "getting-started",
    title: "Getting started",
    summary: "What Nexus is, how to sign in, and a map of every page.",
    blocks: [
      {
        k: "p",
        t: "**Nexus** is one place for the tasks, follow-ups and pending matters of a team and its management. Every task has a number (a **Task ID** such as `T-014`), an owner, a due date and a history. Tasks can belong to a **company** and a **project**, can be split into **subtasks**, and can be seen on a **dashboard**, a **calendar** and in **reports**. Nexus also keeps your **team**, **time**, **attendance**, **evaluations**, **written reports** and **voice messages** together with that work.",
      },
      {
        k: "facts",
        items: [
          { n: "9", l: "roles from CEO to User" },
          { n: "5", l: "access levels" },
          { n: "8", l: "task statuses" },
          { n: "30", l: "colour themes" },
        ],
      },
      { k: "h", t: "Signing in" },
      {
        k: "p",
        t: "When Nexus is connected to its database you sign in with your **email and password**. A Super User creates your login in **Settings, Setup, Team Members** and gives you a temporary password. Change it in **Settings, Setup, Credentials** after you sign in. If you forget it, a Super User can press **Reset password** in the same place. If the screen says your login is not linked to a team member, ask an administrator to check that email.",
      },
      { k: "fig", id: "m-db-signin" },
      {
        k: "note",
        t: "*Create an account* on this screen works only if your organisation has opened sign-up. Normally it is closed, and a Super User creates your login.",
      },
      {
        k: "note",
        t: "Without the database (local mode) Nexus keeps its data in this browser only, and the sign-in screen is a list of profiles to pick from. It is meant for trying the app out.",
      },
      { k: "h", t: "The map of Nexus" },
      {
        k: "diagram",
        id: "appMap",
        cap: "Every page and window in Nexus. The chapters of this manual follow this map.",
      },
      { k: "h", t: "What is on every screen" },
      { k: "fig", id: "m-layout" },
      { k: "h", t: "Install it like an app" },
      {
        k: "p",
        t: "Nexus is an installable web app. In Chrome or Edge use the **Install Nexus** button at the bottom of the navigation panel (or the browser's install icon). On an iPhone or iPad tap **Share**, then **Add to Home Screen**. Once installed it opens in its own window and shows a friendly page if you are offline.",
      },
    ],
  },
  {
    id: "navigation",
    title: "The navigation panel and phone layout",
    summary: "Moving around, docking the panel, dark mode, and how it works on a phone.",
    blocks: [
      { k: "fig", id: "m-panel" },
      { k: "h", t: "What each item does" },
      {
        k: "table",
        head: ["Item", "Opens", "Notes"],
        rows: [
          [
            "Dashboard",
            "The overview",
            "KPI, company, project and team member cards, categories, ageing and attention lists.",
          ],
          [
            "My Projects / Tasks",
            "Your own work",
            "Projects, tasks and subtasks assigned to you. The red number is your overdue tasks.",
          ],
          [
            "Planner & Checks",
            "Tabs for the planner, the calendar and your checklists",
            "The planner shows a small calendar and your lists on one screen.",
          ],
          [
            "Companies",
            "A card per company",
            "Its projects and its open, closed and overdue tasks.",
          ],
          [
            "Projects",
            "A card per project",
            "Progress, budget, dates and team. Administrators also find **Quarantine** (frozen tasks) here.",
          ],
          [
            "All Tasks",
            "The master task list",
            "Every task you are allowed to see. Buttons open **Repeating** tasks (managers and administrators) and **Voice**.",
          ],
          ["Voice", "Voice notes and messages", "Text and tasks from speech."],
          [
            "Categories",
            "A list, then a page per category",
            "Closed at first: click it to open the list. The number beside a category is its open tasks.",
          ],
          [
            "Work Tree",
            "Companies, their projects and their tasks as a tree",
            "Also as a flow chart, by step, and on a timeline.",
          ],
          ["Management reviews", "Review meetings", "Managers and administrators."],
          [
            "Team",
            "Tabs for people and groups, attendance, evaluations and Activity History",
            "Super Users also create logins here.",
          ],
          [
            "Reports",
            "Tabs for charts and tables, and for Generate Reports",
            "Charts export to Excel or PDF. Reports that people write go to a reviewer.",
          ],
          ["Settings", "Appearance, Setup and more", "What you see depends on your role."],
        ],
      },
      {
        k: "note",
        t: "You may see fewer items: a Super User can hide modules for a person. When the panel is docked at the top or bottom, the items after Categories are behind one **More** button.",
      },
      { k: "h", t: "The app menu" },
      {
        k: "p",
        t: "Click the **app icon and name** at the top of the panel (on a phone, in the top bar). The menu shows who is signed in, and holds **Move tool bar**, **Dark mode**, **Full screen** and **Sign out**.",
      },
      { k: "fig", id: "m-app-menu" },
      { k: "h", t: "Moving the panel to any side" },
      {
        k: "p",
        t: "Click the app icon and name and choose a side under **Move tool bar**, or use **Settings, Appearance, Navigation panel position**. The panel can be docked **left, right, top or bottom**. At the top and bottom it becomes a bar; **Categories** turns into a menu.",
      },
      { k: "fig", id: "m-dock-top" },
      {
        k: "tip",
        t: "Click the collapse button to shrink the panel to icons only. It remembers its size and side on this device.",
      },
      { k: "h", t: "Dark mode" },
      {
        k: "p",
        t: "The **Dark mode** switch is in the app menu: click the app icon and name. Turning it on uses your chosen dark theme; turning it off returns to your chosen light theme. The choice is saved on this device.",
      },
      { k: "h", t: "On a phone" },
      {
        k: "p",
        t: "On a phone a **top bar** on every screen shows the app icon and name on the left and your initials on the right. Tap the icon and name for the app menu: your name, dark mode, full screen and Sign out. The panel is replaced by a **bottom bar**: **Dashboard**, **Tasks**, a round **+** for a new task (managers and admins), **My Work** (My Projects / Tasks) and **More**, which holds every other page. The panel position setting does not apply on a phone.",
      },
      { k: "fig", id: "m-mobile-dash" },
      { k: "fig", id: "m-mobile-more" },
    ],
  },
  {
    id: "dashboard",
    title: "Dashboard",
    summary:
      "The overview: filters, KPI, company, project and team member cards, categories, ageing and attention lists.",
    blocks: [
      {
        k: "p",
        t: "The Dashboard answers *how are we doing right now?* Everything on it is clickable: a number always opens the task list that explains it, so the number and the list always agree.",
      },
      { k: "fig", id: "m-dashboard" },
      { k: "h", t: "Filters" },
      {
        k: "p",
        t: "The filters at the top change every card: **company**, **person**, **category**, **priority**, **status**, and a **date range** on the **Raised**, **Due** or **Closed** date. **Clear** removes them all. On a phone the **Filters** button is beside the search at the top; the number on it says how many filters are in use.",
      },
      { k: "h", t: "KPI cards" },
      {
        k: "table",
        head: ["Card", "Counts"],
        rows: [
          [
            "Total Open Tasks",
            "All open tasks (every status that is not Completed, Shifted to MJT or Cancelled).",
          ],
          ["My Open Tasks", "Open tasks assigned to you."],
          ["Overdue Tasks", "Open tasks whose due date has passed."],
          ["Tasks Without Due Dates", "Open tasks with no due date: they need one."],
          ["Closed in Last 30 Days", "Tasks closed in the last 30 days."],
          ["Closed All Time", "Every closed task."],
        ],
      },
      { k: "h", t: "Company and project cards" },
      {
        k: "p",
        t: "There is one card for every active company and one for every running project. The big number is all its tasks; **Open**, **In Progress** and **Closed** are counted as on the team member cards, and **overdue** shows in red when there are any. A company card also says how many of its projects are running; a project card shows how much of its work is closed. Choose a company in the filters to see only its cards.",
      },
      { k: "fig", id: "m-dash-companies" },
      { k: "h", t: "Team member cards" },
      {
        k: "p",
        t: "There is one card for every team member and everyone sees them all. The big number is the member's total tasks. **Open** means not started, pending, waiting or on hold; **In Progress** is counted separately; **Closed** is finished. The line under the name shows **Projects** the person leads and **Subtasks** still open for them.",
      },
      { k: "fig", id: "m-dash-members" },
      { k: "h", t: "Category cards, ageing and attention lists" },
      {
        k: "ul",
        items: [
          "**Category cards** show open and closed tasks per category and open that category's page.",
          "**Task ageing analysis** counts open tasks by days since they were raised: **0–7, 8–30, 31–60, 61–90 and 90+**. Each row is a person that others are **Responsible To** (see Setup, Team Members), plus a **Not set** row and a **Total**.",
          "**Attention lists** show the five most pressing tasks in each group: **Overdue**, **Due within 7 days**, **High-priority open**, **No due date**, **No update in 14+ days** and **Open longer than 60 days**. The day counts are set in Setup, Dashboard Rules.",
        ],
      },
      { k: "h", t: "Rearranging the Dashboard" },
      {
        k: "p",
        t: "Go to **Settings, Appearance, Dashboard and report cards** and click **Edit dashboard layout**. Every card gets a grip to drag it and a size button (or drag the corner). **Done** leaves editing; **Reset** returns to the default. The layout is saved for your login on this device.",
      },
      { k: "fig", id: "m-dash-edit" },
      {
        k: "p",
        t: "Ten card styles (Classic, Flat, Outline, Elevated, Accent top, Accent bar, Soft tint, Glass, Navy, Gradient) are chosen in the same place.",
      },
      { k: "fig", id: "m-card-styles" },
    ],
  },
  {
    id: "all-tasks",
    title: "All Tasks and category pages",
    summary: "The master list: search, filters, columns, bulk actions and keyboard use.",
    blocks: [
      { k: "fig", id: "m-tasks" },
      { k: "h", t: "Reading the list" },
      {
        k: "p",
        t: "Each row is one task. A task in a project shows the project name under the title, and a task with subtasks shows **done/total subtasks**. The **Flag** tells you where it stands: **Overdue**, **Due This Week**, **On Track**, **Set Due Date** (no due date) or **Closed**. **Days** is how long the task has been open (or was open before it closed).",
      },
      {
        k: "ul",
        items: [
          "Click a row (or press **Enter** on it) to open the task. **Arrow keys** move between rows.",
          "Click a **status** or **priority** pill to change it without opening the task.",
          "Click a **column title** to sort; click again to reverse.",
          "**Columns** chooses which columns to show; the next button switches **comfortable** and **compact** rows.",
          "The list shows 50 tasks a page; the pager is at the bottom.",
        ],
      },
      { k: "h", t: "Quick Add" },
      {
        k: "p",
        t: "Managers and administrators have a **Quick Add** line above the list: type a title, choose a category, a person and a priority and press **Enter**. The task starts with the default company, today's date and the **Not Started** status. Press **Q** anywhere to jump to it.",
      },
      { k: "h", t: "Search and filters" },
      {
        k: "p",
        t: "The search box finds text in the Task ID, title, details, latest update, MJT Job ID and old S No. **Filters** adds status, category, company, **project**, person, priority, flag, and due-date and raised-date ranges. Active filters appear as removable chips; **Clear all** removes them.",
      },
      { k: "fig", id: "m-tasks-filters" },
      { k: "h", t: "Selecting several tasks" },
      {
        k: "p",
        t: "Tick the boxes (or the box in the header for the whole page). A bar appears: **Move to category** changes the category of every selected task; **Delete** (administrators only) hides them everywhere but keeps their history. Nexus reports how many were changed and why any could not be.",
      },
      { k: "fig", id: "m-tasks-bulk" },
      { k: "h", t: "Category pages" },
      {
        k: "p",
        t: "Clicking a category (in the panel or on the Dashboard) opens a page with the same list limited to that category, counts for **Open**, **Overdue** and **Closed**, and a **New Task** button that already has the category chosen.",
      },
      { k: "fig", id: "m-category" },
    ],
  },
  {
    id: "task-details",
    title: "Task details and editing",
    summary: "Everything you can see and do on a single task.",
    blocks: [
      {
        k: "p",
        t: "Click any task anywhere in Nexus and its details slide in from the right. The address changes to `/tasks/T-007`, so you can share the link.",
      },
      { k: "fig", id: "m-detail" },
      { k: "h", t: "The top of the task" },
      {
        k: "ul",
        items: [
          "**Edit** opens one form for every field. **More actions (…)** has **Transfer to MJT**, **Cancel Task**, **Reopen**, **Repeating** (managers), and for administrators **Quarantine** and **Delete**.",
          "**Status** and **priority** pills open a menu. Choosing **Shifted to MJT** asks for the MJT Job ID; **Cancelled** asks for a short reason.",
          "**Update Progress** adds a dated note with your name; the newest note shows as the **Latest update**. **Mark Completed** closes the task today.",
          "Click the **title**, **details** or **next step** to edit them in place; **Enter** saves, **Esc** cancels.",
        ],
      },
      { k: "h", t: "Overview" },
      {
        k: "p",
        t: "**Category, Company, Project, Assigned to, Raised, Due date, Closed on, Days open** and **Ageing band**. The **MJT Job ID** shows once the task is shifted to MJT. Managers can reassign from the dropdown and anyone who can edit can set the due date from its calendar.",
      },
      { k: "h", t: "Subtasks" },
      {
        k: "p",
        t: "A task can be split into any number of **subtasks**, each with its own assignee. Tick the box when a subtask is finished. The panel also says who may close the task. The rules are in the chapter *Subtasks and who closes a task* below.",
      },
      { k: "h", t: "Planning and Files" },
      {
        k: "p",
        t: "**Planning** is closed at first; its line shows progress, hours and whether the task is on plan. Open it for the planned and actual dates, estimated hours, what the task depends on, risk, tags and marks, and for **Log time**. **Files** holds documents and photos, up to 20 MB each. A note at the top says when the task repeats or is in quarantine. See *Repeating tasks, planning and files*.",
      },
      { k: "h", t: "Timeline" },
      {
        k: "p",
        t: "The **Timeline** tab lists everything that ever happened to the task, newest first: who created it, every field and status change, progress notes, and subtask events.",
      },
      { k: "fig", id: "m-detail-timeline" },
      { k: "h", t: "The Edit form" },
      { k: "fig", id: "m-edit" },
      {
        k: "note",
        t: "A task cannot be due before it was raised. Administrators can tick *Allow due date before raised date* for old tasks that are being recorded late.",
      },
      { k: "h", t: "Subtasks and who closes a task" },
      {
        k: "ul",
        items: [
          "A manager, the person the task is assigned to, or anyone who has a subtask on it can **add subtasks**, and can give them to **anyone**.",
          "A subtask is marked **done** by the person it is for, by the task's owner, or by an administrator.",
          "Whoever added a subtask, the task's owner or an administrator can change or remove it.",
          "A task that has subtasks is **closed only by the person it is assigned to** (or an administrator). Everyone else works on their own part.",
          "A person with a subtask can **see** the task and its timeline and add notes, but cannot edit the task itself.",
        ],
      },
      {
        k: "diagram",
        id: "closingRule",
        cap: "Subtasks can be handed on, but the task is always closed by its owner.",
      },
    ],
  },
  {
    id: "new-task",
    title: "The New Task window",
    summary:
      "Creating a task: every field, projects and companies, subtasks and the movable window.",
    audience: "Managers and administrators",
    blocks: [
      {
        k: "p",
        t: "Click **New Task** (or press **N**). The form opens in a **floating window**. It does not block the page behind it: you can look something up, then come back.",
      },
      { k: "fig", id: "m-newtask" },
      { k: "h", t: "Moving the window" },
      {
        k: "p",
        t: "Drag the **title bar**, or focus the grip at its left and use the **arrow keys** (hold Shift to move faster). **Double-click** the title bar, or use the move button, to put it back. Nexus remembers where you left it. On a phone the window is a full-screen form.",
      },
      { k: "h", t: "The fields" },
      {
        k: "table",
        head: ["Field", "Required", "Notes"],
        rows: [
          ["Task Title", "Yes", "Up to 200 characters."],
          ["Details / Action", "Yes", "What has to be done."],
          ["Category", "Yes", "Opens the category's page; the last one you used is suggested."],
          ["Company", "Yes", "Starts as the default company. Locked when a project is chosen."],
          ["Project", "No", "Choosing a project selects its company."],
          [
            "Assigned To",
            "Yes",
            "Every active team member, starting with you. People you assign often come first.",
          ],
          ["Priority", "Yes", "Medium by default."],
          ["Status", "Yes", "Not Started by default. A new task cannot start closed."],
          [
            "Due Date",
            "Yes",
            "Cannot be before today. Quick buttons such as Today and Tomorrow help.",
          ],
          ["Subtasks", "No", "Any number, each with an activity and an assignee."],
          ["More details", "No", "Latest Update, Next Step."],
        ],
      },
      { k: "h", t: "Projects and companies" },
      {
        k: "p",
        t: "A project belongs to exactly one company. When you choose a project, the **Company** field changes to the project's company and is locked with the note *Set by the project*. Clear the project to choose a company yourself.",
      },
      { k: "fig", id: "m-newtask-project" },
      { k: "h", t: "Subtasks" },
      {
        k: "p",
        t: "Click **Add subtask** as often as you like. Type what has to be done and choose who does it. A subtask starts assigned to the task's owner.",
      },
      { k: "fig", id: "m-newtask-subtasks" },
      { k: "h", t: "Saving" },
      {
        k: "p",
        t: "**Save task** creates the task and closes the window. **Save & add another** keeps the window open with category, company, project, assignee, priority and status filled in again. **Ctrl or ⌘ + Enter** saves from anywhere in the window. Saving twice quickly never creates two tasks.",
      },
    ],
  },
  {
    id: "my-work",
    title: "My Projects / Tasks",
    summary: "Your own work in one place: projects, tasks and subtasks.",
    blocks: [
      {
        k: "p",
        t: "This page lists everything assigned to **you**: the **projects** you lead (each with the tasks under it), your **tasks**, and the **subtasks** other people have given you. Anything assigned to you also appears on your card on the Dashboard.",
      },
      { k: "fig", id: "m-my" },
      {
        k: "ul",
        items: [
          "**Projects**: expand a project to see every task in it that you may see. You can act (status, progress notes, Done) only on tasks that are yours, or if you are a manager.",
          "**Tasks** are grouped: *Overdue*, *Due today*, *In progress*, *Waiting*, *Upcoming* and *Completed* (the last 30 days, folded away by default). Use the pill to change the status, **Done** to complete, or the line below each task to add a progress update.",
          "**Subtasks assigned to me**: tick one when your part is finished. Click its task to see the whole picture.",
        ],
      },
      { k: "tip", t: "On a phone this page is the **My Work** button in the bottom bar." },
    ],
  },
  {
    id: "activity",
    title: "Activity History",
    summary: "An audit trail of everything that happened to tasks.",
    blocks: [
      {
        k: "p",
        t: "Activity History is a tab of **Team**. It lists events across all the tasks you can see, grouped by day, newest first.",
      },
      { k: "fig", id: "m-activity" },
      {
        k: "ul",
        items: [
          "**Filters**: from and to dates, a task (code or title), a person, an event type and a source.",
          "**Event types**: Created, Field changed, Status changed, Closed, Reopened, Progress added, Deleted and Imported. Subtask events appear as *Field changed*.",
          "**Source** is *App* (typed in Nexus) or *Imported* (from an Excel import).",
          "**Export Excel** saves the filtered list as a spreadsheet.",
        ],
      },
    ],
  },
  {
    id: "work-tree",
    title: "Work Tree",
    summary: "Every company, its projects and their tasks in one picture.",
    blocks: [
      {
        k: "p",
        t: "**Work Tree** puts each task under its project, and each project under its company. Click a task to open it; closing it brings you back to the same place.",
      },
      { k: "fig", id: "m-tree" },
      { k: "h", t: "Four ways to look at it" },
      {
        k: "table",
        head: ["View", "Shows", "Good for"],
        rows: [
          [
            "Tree",
            "Companies, projects, tasks and subtasks that open and close",
            "Finding where a task belongs.",
          ],
          [
            "Flow chart",
            "The same structure as joined boxes, left to right",
            "Explaining the structure to someone.",
          ],
          [
            "Steps",
            "Each project's tasks under Not started, In progress, Waiting / on hold and Closed",
            "Seeing where work is stuck.",
          ],
          [
            "Timeline",
            "A bar from the day a task was raised to its due or closing date",
            "Seeing what overlaps and what is late.",
          ],
        ],
      },
      { k: "fig", id: "m-tree-chart" },
      { k: "fig", id: "m-tree-steps" },
      { k: "fig", id: "m-tree-timeline" },
      {
        k: "ul",
        items: [
          "Filter by **company**, **project**, **person** and open or closed tasks, or type in **Find in the tree**.",
          "The **+** on a project starts a new task with that project and company already chosen (managers and administrators).",
          "Tasks without a project are listed under **No project** in their company.",
          "**Options** hides companies and projects without tasks, and hides subtasks. Your view and options are remembered in this browser.",
          "**Tree** on a company or project card opens the Work Tree for just that one.",
        ],
      },
      {
        k: "note",
        t: "Everyone sees every task. A Super User can switch off a company or project for one person, so two people can still see different trees.",
      },
    ],
  },
  {
    id: "calendar",
    title: "Planner and calendar",
    summary: "Tasks on their due dates, events such as meetings, and your checklists beside them.",
    blocks: [
      {
        k: "p",
        t: "**Planner & Checks** always shows **your own** work: tasks assigned to you or on which you have a subtask, the start and end dates of your projects, events that concern you, and your checklists. To see other people's tasks use **All Tasks** or **Work Tree**. It has three tabs. **Planner** fits a small calendar and your checklists on one screen. **Calendar** is the full-size calendar. **Checklists** shows only your lists (see *Checklists and quarantine*).",
      },
      { k: "fig", id: "m-db-planner" },
      { k: "fig", id: "m-calendar" },
      {
        k: "ul",
        items: [
          "**Month**, **Week** and **Day** views; the arrows move forward and back and **Today** returns to now.",
          "A task sits on its **due date**. Overdue tasks are in red and also listed in an **Overdue** panel above the calendar.",
          "Filter by **category**. **Show closed** adds finished tasks.",
          "Click a day to list its tasks; click a task to open it.",
        ],
      },
      { k: "h", t: "Events and invitations" },
      {
        k: "p",
        t: "**Events** are meetings, deadlines, milestones, reviews and training. They are listed above the calendar (below it in the Planner) for the dates you are looking at. Everyone except guests can add one.",
      },
      { k: "fig", id: "m-db-events" },
      { k: "fig", id: "m-db-event-form" },
      {
        k: "ul",
        items: [
          "**Who can see it**: everyone (guests too), the team, or only the people invited.",
          "Everyone you **invite** gets a notification, and a reminder shortly before the day.",
          "You can change or delete events you made; administrators can change any event.",
        ],
      },
    ],
  },
  {
    id: "reports",
    title: "Reports",
    summary: "Charts and tables, with Excel and PDF export.",
    blocks: [
      { k: "fig", id: "m-reports" },
      {
        k: "p",
        t: "To move, resize or restyle these cards, open **Settings, Appearance, Dashboard and report cards** and click **Edit reports layout**. **Done** leaves editing. The Excel and PDF exports keep their usual order.",
      },
      { k: "fig", id: "m-reports-layout" },
      {
        k: "table",
        head: ["Report", "Shows"],
        rows: [
          ["Open vs Closed", "How many tasks are open and closed."],
          ["Category-wise distribution", "Open and closed tasks in each category."],
          ["Assignee-wise workload", "Each person's open, in-progress and closed tasks."],
          ["Priority-wise distribution", "Tasks by priority."],
          ["Overdue report", "Every overdue task and how many days over."],
          [
            "Ageing matrix and ageing report",
            "Open tasks by days since raised, and the full list.",
          ],
          ["Monthly closure report", "Tasks raised and closed in each of the last 12 months."],
          ["Company-wise distribution", "Tasks per company."],
        ],
      },
      {
        k: "p",
        t: "The filters at the top (date field and range, category, company, person) apply to every report. **Excel** downloads every report as a sheet in one workbook; **PDF** produces a printable report.",
      },
    ],
  },
  ...MODULE_CHAPTERS,
  {
    id: "settings-overview",
    title: "Settings: an overview",
    summary: "Which Settings tabs you see, and what each is for.",
    blocks: [
      { k: "fig", id: "m-settings-tabs" },
      {
        k: "table",
        head: ["Tab", "For", "Who sees it"],
        rows: [
          [
            "Appearance",
            "Themes, dark mode, backgrounds, panel position, icon packs, dashboard and report cards",
            "Everyone",
          ],
          [
            "Setup",
            "Credentials, Companies, Projects, Team Members, Categories, Priorities, Statuses, Task ID, Dashboard Rules",
            "Admins and Super Users; everyone sees Credentials",
          ],
          [
            "Access Control",
            "What each access level can do, and who has which",
            "Admins and Super Users",
          ],
          ["Data Import", "Bring tasks in from Excel", "Admins and Super Users"],
          [
            "Voice & AI",
            "Transcription plan, use and daily limit",
            "Everyone; Super Users change it",
          ],
          ["Version & Build", "Version, build, update check, release notes", "Everyone"],
          ["User Manual", "This manual", "Everyone"],
          ["Tutorial", "Step-by-step guides", "Everyone"],
        ],
      },
      {
        k: "note",
        t: "Appearance choices are saved **on the device you are using**. Setup and the other administrator tabs change things for everybody.",
      },
    ],
  },
  {
    id: "appearance",
    title: "Settings: Appearance",
    summary: "Make Nexus look the way you like, with a live preview.",
    blocks: [
      { k: "fig", id: "m-appearance" },
      {
        k: "p",
        t: "At the top is a **Preview**: a small copy of the app that follows every choice. Below it are six sections that work like an accordion: opening one closes the others.",
      },
      { k: "h", t: "Themes and dark mode" },
      {
        k: "p",
        t: "There are **30 themes**: the original **Nexus** look and 15 soft **light** themes, three **white** themes (Pure White, White Raised with slightly lifted cards, and White Burgundy with burgundy text), six **deep colour** themes (a light page with a dark-coloured navigation panel: Ink Navy, Pine Forest, Claret Wine, Lagoon Teal, Amethyst, Cocoa Brown) and five **dark** themes. The navigation panel takes its colours from the theme.",
      },
      { k: "fig", id: "m-appearance-themes" },
      { k: "h", t: "Background colours" },
      {
        k: "p",
        t: "Twelve palettes for the page behind the cards (Snow, Ivory, Sand, Peach, Blush, Lilac, Sky, Aqua, Mint, Sage, Slate, Graphite). Each has a light and a dark version. **Theme default** switches it off.",
      },
      { k: "fig", id: "m-appearance-bg" },
      { k: "h", t: "Navigation panel position" },
      { k: "fig", id: "m-appearance-dock" },
      { k: "h", t: "Icon packs" },
      {
        k: "p",
        t: "Seven packs restyle every icon: **Windows 11** (the default, Microsoft's Fluent icons), **macOS**, **Glass**, **Linux**, **Fedora**, **CentOS** and **Classic**. They use open-licensed icon sets in each system's style; no operating-system artwork or logos are included.",
      },
      { k: "fig", id: "m-appearance-icons" },
      { k: "h", t: "Login screen" },
      {
        k: "p",
        t: "Pick one of ten sign-in screens, each with the Nexus icon and a short tour of what the app does: **Classic** (calm card with a one-line summary), **Split Showcase** (brand panel beside the form), **Dashboard Preview** (a sample dashboard beside the form), **Focus Night** (dark, with a tile for every part of the app) **Workflow Journey** (company, project, task, subtasks, done), **Executive Navy** (formal brief with headline figures), **Aurora Glass** (soft colour and a frosted card), **Bento Board** (a tile for every idea), **Team Spotlight** (member cards) and **Guided Tour** (click any idea to read about it). **Preview full size** shows a design before you choose it. **Scale and screen ratio** sets how the screen is sized: **Fit to screen (100%)** shows it at normal size and scrolls if the window is small, **Fit to scale** scales the whole design to any window or screen shape with no scrolling. The choices apply before you sign in, on this device.",
      },
      { k: "h", t: "Full screen" },
      {
        k: "p",
        t: "The **Full screen** switch sits next to **Dark mode** (in the app menu and in Settings, Appearance) and in the corner of the sign-in screen. Press **Esc** to leave. It is hidden on browsers that cannot go full screen, such as iPhone Safari.",
      },
      { k: "fig", id: "m-appearance-login" },
      { k: "h", t: "Dashboard and report cards" },
      {
        k: "p",
        t: "The Dashboard and **Reports, Charts & tables** each have their own set: **Edit dashboard layout** or **Edit reports layout** (move and resize cards), **Reset layout and style**, and ten **card styles** (see the Dashboard chapter).",
      },
    ],
  },
  {
    id: "setup",
    title: "Settings: Setup",
    summary: "Companies, projects, people and the lists that tasks use.",
    blocks: [
      {
        k: "p",
        t: "Setup starts with **Credentials**, which everyone sees: change your password, or set an app lock PIN for this device. It stays folded until you open it (see *Credentials* below). After it are eight sections for Admins and Super Users, in this order. Each section folds open and closed and Nexus remembers which.",
      },
      { k: "h", t: "Credentials (everyone)" },
      { k: "fig", id: "m-db-credentials" },
      {
        k: "ul",
        items: [
          "**Change password**: type the current password, then the new one twice. At least 8 characters.",
          "**App lock**: a PIN of 4 to 6 digits for this device. Nexus asks for it when it opens and after five minutes away. After five wrong tries, or with **Forgot PIN**, you sign in again and the PIN is removed. The PIN never leaves the device.",
        ],
      },
      { k: "h", t: "1. Companies" },
      {
        k: "p",
        t: "The businesses tasks belong to. Each company has a name, a short code and an **Active** switch. Exactly one company is the **Default company**: new tasks and imports start with it. Switching **Default company** on for another company moves the default; the default cannot be switched off, deactivated or deleted until another company takes over.",
      },
      { k: "fig", id: "m-setup-companies" },
      { k: "h", t: "2. Projects" },
      {
        k: "p",
        t: "A project has a **name**, belongs to one **company**, and may be **assigned to a team member** (the project lead). Projects appear in the New Task window and the Edit form. A project that has tasks cannot move to another company or be deleted (deactivate it instead).",
      },
      { k: "fig", id: "m-setup-projects" },
      { k: "h", t: "3. Team Members" },
      {
        k: "p",
        t: "The one place where people are added and changed. Click a person, or **Add team member**. The pencil on a card in **Team** opens the same form.",
      },
      { k: "fig", id: "m-setup-members" },
      {
        k: "table",
        head: ["Part of the form", "What it holds", "Who changes it"],
        rows: [
          [
            "Profile",
            "Full name, short code, **role**, department, responsible to, evaluator, phone, skills, active, include in attendance",
            "Admins and Super Users",
          ],
          [
            "Access and login",
            "**Access level**, email, and **Create login** or **Reset password**",
            "Super Users (Admins may change the email)",
          ],
          [
            "Companies, projects and pages",
            "A switch for each company, project and page. **Everything is on**; switch off what the person should not see. Extra delete rights are here too.",
            "Super Users",
          ],
        ],
      },
      {
        k: "ul",
        items: [
          "**Role** is the job: CEO, COO, Managing Director, Director, Manager, Assistant Manager, Executive, Intern or User. It is only a title and gives no rights.",
          "**Responsible to** is the person this one reports to. The Dashboard's ageing table is grouped by it.",
          "Switching a company off also switches off its projects. New companies and projects are on for everyone by themselves.",
          "Work that is assigned to a person always shows to them, even in a company or project that is switched off.",
        ],
      },
      { k: "fig", id: "m-db-member" },
      { k: "fig", id: "m-db-permissions" },
      { k: "h", t: "4. Categories, 5. Priorities, 6. Statuses" },
      {
        k: "p",
        t: "Lists that tasks use. Reorder categories and statuses with the arrows. A category, priority or status that tasks use cannot be deleted; switch it off instead. The eight **system statuses** can be renamed and recoloured but not deleted, and cannot change between open and closed.",
      },
      { k: "fig", id: "m-setup-categories" },
      { k: "fig", id: "m-setup-priorities" },
      { k: "fig", id: "m-setup-statuses" },
      { k: "h", t: "7. Task ID" },
      {
        k: "p",
        t: "The **prefix** (default `T-`) and the **next number**. The number can only go up and never below the highest number already used, so a Task ID is never reused.",
      },
      { k: "fig", id: "m-setup-taskid" },
      { k: "h", t: "8. Dashboard Rules" },
      {
        k: "p",
        t: "Three numbers of days: what counts as **due this week** (default 7), how long without an update before a task shows as **No recent update** (14), and how long a task can stay open before it shows as **Open a long time** (60).",
      },
      { k: "fig", id: "m-setup-rules" },
      { k: "h", t: "9. Refresh Time Settings (Super Users)" },
      {
        k: "p",
        t: "Open screens show what others change by themselves. Here a Super User chooses how often, **for everyone**: **Off**, **15 seconds**, **30 seconds** (the normal choice), **1 minute** or **5 minutes**.",
      },
      {
        k: "ul",
        items: [
          "Each time the app asks one small question: has anything changed? It loads data only when the answer is yes.",
          "It never refreshes while someone is typing, has a form or list open, or has just tapped or scrolled. It stops when the app is not on screen.",
          "Your own changes are saved at once, whatever you choose here.",
        ],
      },
      { k: "fig", id: "m-db-refresh" },
      {
        k: "p",
        t: "The **Quota monitor** below it shows how much of the free Supabase and GitHub plans is used: green, amber from **70%** and red from **90%**. Super Users get a notification at both points. **Change limits** is for when your plan changes. Two numbers can't be read by the app: **Data transfer** has a link to your Supabase page, and GitHub gives no number for **Visitor data**.",
      },
    ],
  },
  {
    id: "access-control",
    title: "Settings: Access Control",
    summary: "Who may do what: Super User, Admin, Manager, Member and Guest.",
    audience: "Admins and Super Users",
    blocks: [
      {
        k: "p",
        t: "Every team member has an **access level**. It is separate from the role, which only describes the job. This tab explains the levels and shows who has which; **Open** goes to the person's form, where a Super User changes it.",
      },
      { k: "fig", id: "m-access" },
      {
        k: "table",
        head: ["Access level", "What it means"],
        rows: [
          [
            "Super User",
            "Everything. The only one who gives access levels and logins, and switches companies, projects and pages off for a person.",
          ],
          [
            "Admin",
            "Settings, import, delete, team members and the audit log; changes every task.",
          ],
          ["Manager", "Creates, assigns and changes every task, and evaluates people."],
          [
            "Member",
            "Sees every task. Changes the tasks and subtasks assigned to them, and adds notes, files and time to them.",
          ],
          ["Guest", "Read-only: sees every task and cannot change, create or comment."],
        ],
      },
      {
        k: "warn",
        t: "There must always be at least one active Super User who can sign in. Nexus will not let the last one be demoted or deactivated.",
      },
      {
        k: "p",
        t: "A person added by an Admin starts as a **Member** until a Super User chooses another level.",
      },
    ],
  },
  {
    id: "data-import",
    title: "Settings: Data Import",
    summary: "Bring tasks in from an Excel workbook, safely.",
    audience: "Admins and Super Users",
    blocks: [
      {
        k: "p",
        t: "The tab opens with **Import instructions**. Read them first: they say how to prepare the workbook and what happens to it.",
      },
      { k: "fig", id: "m-import" },
      {
        k: "flow",
        cap: "The five steps of an import. Nothing is saved before step 4.",
        steps: [
          { t: "Upload", d: "Choose an .xlsx, .xlsm, .xls or .csv file.", tone: "start" },
          {
            t: "Map columns",
            d: "Nexus matches your column names to its fields. Fix any that are wrong.",
          },
          {
            t: "Map values",
            d: "Match your categories, companies, people, priorities and statuses to Nexus's, or create them.",
          },
          { t: "Preview", d: "Errors and warnings per row. Click Import to save.", tone: "warn" },
          {
            t: "Summary",
            d: "How many were imported, skipped as duplicates or unmatched.",
            tone: "end",
          },
        ],
      },
      {
        k: "ul",
        items: [
          "Only the **Task** column is required. Other names such as *Title*, *Owner* or *Deadline* are matched automatically.",
          "An optional second sheet with **Task ID**, **Update Date** and **Update** becomes the progress history.",
          "Existing Task IDs are **never overwritten** and uploading the same file twice adds nothing.",
          "Big files are sent in batches. If a batch fails, upload the same file again to finish.",
          "Each import is recorded in the Audit Log (Settings, Version & Build).",
        ],
      },
    ],
  },
  VOICE_AI_CHAPTER,
  {
    id: "audit-version",
    title: "Version & Build, Audit Log, and this Manual",
    summary: "The remaining Settings tabs.",
    blocks: [
      { k: "h", t: "Audit Log (Admins and Super Users)" },
      {
        k: "p",
        t: "Open **Settings, Version & Build** and click **Audit Log**. It is a record of every change to Setup (who, what, when, and the old and new values) and every import. It cannot be edited. Find an entry by **date** (from, to), **user** and **action** (Added, Changed, Deleted and so on); **System** means the app did it by itself. **Clear filters** shows everything again.",
      },
      { k: "fig", id: "m-audit" },
      { k: "h", t: "Version & Build (everyone)" },
      {
        k: "p",
        t: "Shows the **version**, **build number**, **commit** and **build time**, whether Nexus is connected to the database, whether it is running as an installed app, and offline support. **Check for updates** looks for a newer version; if one is ready, reload to use it. **What's new** lists the release notes.",
      },
      { k: "fig", id: "m-version" },
      { k: "tip", t: "When you report a problem, say the version and build number shown here." },
      { k: "h", t: "User Manual and Tutorial (everyone)" },
      {
        k: "p",
        t: "Pick a chapter on the left (a dropdown on a phone). **Download this chapter (PDF)** saves just that chapter; **Download the whole manual (PDF)** saves all of it. The Tutorial works the same way.",
      },
      { k: "fig", id: "m-manual-tab" },
    ],
  },
  {
    id: "roles-permissions",
    title: "Roles and permissions",
    summary: "What each access level can do. The role is only a job title.",
    blocks: [
      {
        k: "p",
        t: "The **access level** (Super User, Admin, Manager, Member, Guest) says what a person may do. The **role** (CEO, Director, Manager, ...) says what job they do and gives no rights: a CEO with the level Guest can only read.",
      },
      {
        k: "p",
        t: "**Everyone sees all tasks.** Changing them is a separate right.",
      },
      {
        k: "diagram",
        id: "tierMap",
        cap: "Seeing and changing work, by access level.",
      },
      {
        k: "diagram",
        id: "permissions",
        cap: 'What each level can do. "own only" means only tasks assigned to that person (or on which they have a subtask); for evaluations, only the people they evaluate.',
      },
      {
        k: "note",
        t: "The rules are enforced in the database as well as in the screens, so they hold however Nexus is reached.",
      },
    ],
  },
  {
    id: "data-rules",
    title: "Rules, statuses and glossary",
    summary: "How records relate, the life of a task, key rules, shortcuts and a glossary.",
    blocks: [
      { k: "h", t: "How the records relate" },
      { k: "diagram", id: "dataModel" },
      { k: "h", t: "The life of a task" },
      {
        k: "diagram",
        id: "taskLifecycle",
        cap: "Open statuses can be changed freely. The three closed statuses stop the ageing clock; Reopen puts a task back to In Progress.",
      },
      {
        k: "table",
        head: ["Status", "Open or closed", "Needs"],
        rows: [
          ["Not Started, In Progress, Pending, Waiting on Others, On Hold", "Open", ""],
          ["Completed", "Closed", "Closed date is today (administrators can backdate)."],
          ["Shifted to MJT", "Closed", "An MJT Job ID."],
          ["Cancelled", "Closed", "A short reason (saved as a note)."],
        ],
      },
      { k: "h", t: "Flags and ageing" },
      {
        k: "table",
        head: ["Flag", "Meaning"],
        rows: [
          ["Overdue", "Open and the due date has passed."],
          ["Due This Week", "Open and due within the *due soon* days (default 7)."],
          ["On Track", "Open and due later."],
          ["Set Due Date", "Open with no due date."],
          ["Closed", "Finished."],
        ],
      },
      {
        k: "p",
        t: "**Ageing** counts days from the **raised** date to today (or to the closed date). Bands: 0–7, 8–30, 31–60, 61–90, 90+.",
      },
      { k: "h", t: "Keyboard shortcuts" },
      {
        k: "table",
        head: ["Keys", "Does"],
        rows: [
          ["/", "Jump to the global search"],
          ["N", "New Task (managers and admins)"],
          ["Q", "Quick Add (managers and admins)"],
          ["Ctrl / ⌘ + Enter", "Save in the New Task window"],
          ["↑ ↓ and Enter", "Move through the task list and open a task"],
          ["Esc", "Close a window or cancel an edit"],
        ],
      },
      { k: "h", t: "Glossary" },
      {
        k: "table",
        head: ["Term", "Meaning"],
        rows: [
          ["Task ID", "The task's number, e.g. T-014. It never changes and is never reused."],
          ["Raised date", "The day the task was created (or recorded)."],
          [
            "Assigned to",
            "The task's owner. Only they (or an admin) close a task that has subtasks.",
          ],
          ["Responsible To", "The person a team member reports to; groups the ageing table."],
          ["Project lead", "The team member a project is assigned to."],
          ["MJT Job ID", "A reference number needed when a task is shifted to MJT."],
          ["Old S No", "The serial number from an older spreadsheet. The search finds it."],
          ["Quarantine", "A task frozen by an administrator until it is restored."],
          ["Repeating task", "A pattern that makes a new task for each due date."],
          ["Module", "A page such as Attendance or Voice that can be hidden for one person."],
          ["Transcribe", "Turn a voice message into text."],
          ["Default company", "The one company new tasks and imports start with."],
          [
            "Soft delete",
            "Delete hides a task everywhere but keeps its history; an administrator can still see that it was deleted.",
          ],
        ],
      },
    ],
  },
];
