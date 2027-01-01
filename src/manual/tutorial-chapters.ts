import { MODULE_TUTORIALS } from "./module-tutorials";
import type { Chapter } from "./types";

/**
 * The Tutorial: sequences to follow, with a screenshot for every step, flowcharts, and troubleshooting charts.
 * (The User Manual is the reference; the Tutorial is "do this, then this".)
 */
export const TUTORIAL: Chapter[] = [
  {
    id: "first-day",
    title: "Your first day with Nexus",
    summary: "Sign in, find your way around and make Nexus look the way you like.",
    blocks: [
      {
        k: "flow",
        cap: "Your first ten minutes",
        steps: [
          { t: "Sign in", d: "With the email and password you were given.", tone: "start" },
          { t: "Look around", d: "Dashboard, All Tasks, My Projects / Tasks." },
          { t: "Find your work", d: "Open My Projects / Tasks." },
          { t: "Make it yours", d: "Theme, dark mode, panel position." },
          { t: "Install it", d: "Add it to your desktop or phone.", tone: "end" },
        ],
      },
      {
        k: "steps",
        items: [
          {
            t: "Sign in",
            d: "Use the email and temporary password a Super User gave you.",
            fig: "m-db-signin",
          },
          {
            t: "Change your password",
            d: "Go to **Settings, Setup, Credentials** and choose your own. You can also set a PIN for this device there.",
            fig: "m-db-credentials",
          },
          {
            t: "Meet the screen",
            d: "The navigation panel on the left takes you everywhere. The header has the search, **Quick Add** and **New Task**.",
            fig: "m-layout",
          },
          {
            t: "Open the app menu",
            d: "Click the app icon and name. Your name, **Move tool bar**, **Dark mode**, **Full screen** and **Sign out** are there.",
            fig: "m-app-menu",
          },
          {
            t: "Open My Projects / Tasks",
            d: "Everything assigned to you is here: projects, tasks and subtasks.",
            fig: "m-my",
          },
          {
            t: "Look at the bell",
            d: "New tasks, reminders and voice messages show there. Press **Turn on device alerts** to see them like other apps' alerts.",
            fig: "m-db-bell",
          },
          {
            t: "Choose a theme",
            d: "Go to **Settings, Appearance** and click a theme. The preview and the whole app change at once.",
            fig: "t-personalize-1",
          },
        ],
      },
      {
        k: "tip",
        t: "You can change the way Nexus looks as often as you like; it only changes it for you, on this device.",
      },
    ],
  },
  {
    id: "create-task",
    title: "Create your first task",
    summary: "From the New Task button to a task in the list.",
    audience: "Managers and administrators",
    blocks: [
      {
        k: "flow",
        cap: "Creating a task",
        steps: [
          { t: "New Task", d: "Button or the N key.", tone: "start" },
          { t: "Describe it", d: "Title and details." },
          { t: "Place it", d: "Category, project, company." },
          { t: "Give it an owner and a date", d: "Assigned To, priority, due date." },
          { t: "Save", d: "The Task ID appears.", tone: "end" },
        ],
      },
      {
        k: "steps",
        items: [
          {
            t: "Click **New Task**",
            d: "It is at the top of the navigation panel and in the page header.",
            fig: "t-newtask-1",
          },
          {
            t: "Fill in the form",
            d: "Give the task a clear title and say what has to be done. Choose the **category**. If it belongs to a **project**, pick it: the **company** fills in by itself. Choose the due date.",
            fig: "t-newtask-2",
          },
          {
            t: "Click **Save task**",
            d: "A message shows the new **Task ID**. The task is now in **All Tasks**, on the Dashboard and in the assignee's My Projects / Tasks.",
            fig: "t-newtask-3",
          },
        ],
      },
      {
        k: "tip",
        t: "Press **Ctrl or ⌘ + Enter** to save without reaching for the mouse. **Save & add another** keeps the window open for the next one.",
      },
      {
        k: "note",
        t: "The New Task window floats. Drag it by its title bar to somewhere it does not cover what you are looking at.",
      },
    ],
  },
  {
    id: "work-a-task",
    title: "Work a task from start to finish",
    summary: "Change the status, report progress, and complete the task.",
    blocks: [
      {
        k: "diagram",
        id: "taskLifecycle",
        cap: "A task moves through open statuses and ends in one of three closed statuses.",
      },
      {
        k: "steps",
        items: [
          {
            t: "Change the status",
            d: "In any list, click the coloured status. Pick **In Progress** when you start. **Shifted to MJT** asks for the MJT Job ID; **Cancelled** asks for a reason.",
            fig: "t-work-status",
          },
          {
            t: "Report progress",
            d: "Open the task and type in the box at the bottom, then press **Enter**. Your note is dated and signed, and becomes the *Latest update*.",
            fig: "t-work-progress",
          },
          {
            t: "Finish",
            d: "Click **Mark Completed**. The task closes today and stops ageing. Closed it by mistake? Use **More actions, Reopen**.",
            fig: "t-work-complete",
          },
        ],
      },
      {
        k: "warn",
        t: "A task that has subtasks can only be closed by the person it is assigned to (or an administrator). See the next tutorial.",
      },
    ],
  },
  {
    id: "subtasks",
    title: "Share a task with subtasks",
    summary: "Split a task into parts, hand the parts to colleagues, and close the task.",
    blocks: [
      {
        k: "flow",
        cap: "How a task with subtasks is worked",
        steps: [
          { t: "Owner adds subtasks", d: "Each with an assignee.", tone: "start" },
          { t: "Colleagues see them", d: "In My Projects / Tasks." },
          { t: "Each does their part", d: "Ticks the subtask when finished." },
          { t: "Anyone with a subtask may add more", d: "And give them to someone else." },
          { t: "Owner closes the task", d: "Only the person it is assigned to.", tone: "end" },
        ],
      },
      { k: "diagram", id: "closingRule" },
      {
        k: "steps",
        items: [
          {
            t: "Open the task and add a subtask",
            d: "In **Subtasks**, type what has to be done, choose who does it, and click **Add**. You can add as many as you need.",
            fig: "t-subtasks-1",
          },
          {
            t: "The colleague finds it",
            d: "A subtask appears in the colleague's **My Projects / Tasks** under *Subtasks assigned to me*, and on their card on the Dashboard. They can also open the task to see the whole picture.",
            fig: "t-subtasks-2",
          },
          {
            t: "They tick it off",
            d: "When their part is done they tick the box. The task shows *2 of 5 done*.",
            fig: "t-subtasks-3",
          },
        ],
      },
      {
        k: "note",
        t: "A person who has a subtask can add further subtasks to the same task and give them to anyone. They cannot change the task itself, and the task is still closed only by its owner.",
      },
      {
        k: "fig",
        id: "m-newtask-subtasks",
        cap: "You can also add subtasks while creating the task.",
      },
    ],
  },
  {
    id: "find-and-bulk",
    title: "Find tasks and change many at once",
    summary: "Search, filters, and the bulk Move and Delete actions.",
    blocks: [
      {
        k: "flow",
        cap: "Finding and acting on tasks",
        steps: [
          { t: "Search or filter", d: "Search box, Filters, tabs.", tone: "start" },
          { t: "Check the chips", d: "Active filters show as chips." },
          { t: "Tick the tasks", d: "Row boxes, or the header box." },
          { t: "Move or delete", d: "Selection bar buttons.", tone: "end" },
        ],
      },
      {
        k: "steps",
        items: [
          {
            t: "Open All Tasks and use the search box or **Filters**",
            d: "Combine status, category, company, project, person, priority, flag and dates.",
            fig: "m-tasks-filters",
          },
          {
            t: "Tick the tasks you want to change",
            d: "The selection bar shows how many are selected. **Move to category** is for managers and administrators; **Delete** is for administrators.",
            fig: "m-tasks-bulk",
          },
        ],
      },
      {
        k: "tip",
        t: "Click any number on the Dashboard to arrive at the exact list behind it, already filtered.",
      },
    ],
  },
  {
    id: "dashboard-reports",
    title: "Read the Dashboard and export reports",
    summary: "Turn the numbers into decisions.",
    blocks: [
      {
        k: "flow",
        cap: "A weekly review",
        steps: [
          { t: "Overdue", d: "Open the Overdue card.", tone: "start" },
          { t: "People", d: "Check each team member card." },
          { t: "Ageing", d: "Look at the 61–90 and 90+ columns." },
          { t: "Reports", d: "Export Excel or PDF.", tone: "end" },
        ],
      },
      {
        k: "steps",
        items: [
          {
            t: "Start with the attention lists",
            d: "Overdue, due soon, high priority and no due date are listed first. Click **View all** to open the full list.",
            fig: "m-dashboard",
          },
          {
            t: "Check each person",
            d: "The team member cards show who is loaded and who is stuck. Click **In Progress** or **Open** to see exactly which tasks.",
            fig: "m-dash-members",
          },
          {
            t: "Export",
            d: "In **Reports** use **Excel** for a workbook or **PDF** for a printable report.",
            fig: "m-reports",
          },
        ],
      },
      {
        k: "note",
        t: "If the Dashboard looks different from All Tasks, check its filters first: the Dashboard obeys the filters at its top.",
      },
    ],
  },
  {
    id: "see-the-tree",
    title: "See how all the work fits together",
    summary: "Follow a task from its company and project in the Work Tree.",
    blocks: [
      {
        k: "flow",
        cap: "How work is grouped",
        steps: [
          { t: "Company", d: "The business the work is for.", tone: "start" },
          { t: "Project", d: "A piece of work inside it." },
          { t: "Task", d: "One job, with one owner." },
          { t: "Subtask", d: "A part of the job.", tone: "end" },
        ],
      },
      {
        k: "steps",
        items: [
          {
            t: "Start at **Companies**",
            d: "Each card counts the company's projects and its open, closed and overdue tasks. Click **Tree** on a card.",
            fig: "m-db-companies",
          },
          {
            t: "Open and close the branches",
            d: "**Work Tree** lists projects under the company and tasks under each project. **Projects only** closes the tasks; **Expand all** opens everything.",
            fig: "m-tree",
          },
          {
            t: "Add a task in the right place",
            d: "Press **+** on a project (managers and administrators). The project and company are already filled in.",
          },
          {
            t: "Show the structure to someone",
            d: "Choose **Flow chart** at the top. Click a box to close its branch.",
            fig: "m-tree-chart",
          },
          {
            t: "Find where work is stuck",
            d: "Choose **Steps**. Many tasks under **Waiting / on hold** means somebody needs a call.",
            fig: "m-tree-steps",
          },
          {
            t: "See what overlaps",
            d: "Choose **Timeline**. The red line is today; an open bar that ends before it is overdue.",
            fig: "m-tree-timeline",
          },
        ],
      },
      {
        k: "tip",
        t: "Nexus remembers your view and closed branches in this browser, so you continue where you stopped.",
      },
    ],
  },
  {
    id: "company-setup",
    title: "Set up your company",
    summary: "Companies, projects and team members, in the right order.",
    audience: "Admins and Super Users",
    blocks: [
      {
        k: "flow",
        cap: "Set up in this order",
        steps: [
          { t: "Companies", d: "And choose the default.", tone: "start" },
          { t: "Projects", d: "Each belongs to a company." },
          { t: "Team members", d: "Role and Responsible To." },
          { t: "Categories, priorities, statuses", d: "Tidy the lists." },
          { t: "Access Control", d: "Who may do what.", tone: "end" },
        ],
      },
      {
        k: "steps",
        items: [
          {
            t: "Open **Settings, Setup**",
            d: "Sections fold open and closed. The first is **Companies**.",
            fig: "t-setup-1",
          },
          {
            t: "Add a company",
            d: "Name, short code and, if you like, **Upload picture**. Switch on **Default company** only if new tasks should start with it: there is always exactly one default.",
            fig: "t-setup-company",
          },
          {
            t: "Add a project",
            d: "Choose its company and, if you like, the team member who leads it. The lead sees the project in My Projects / Tasks.",
            fig: "m-setup-projects",
          },
          {
            t: "Add team members",
            d: "Name, short code, **role**, who they are responsible to, and (Super Users) their **access level**. Email is for their login.",
            fig: "t-setup-member",
          },
        ],
      },
      {
        k: "tip",
        t: "Add people before you assign tasks to them, and give each person the email they will sign in with.",
      },
      {
        k: "note",
        t: "You can also add companies on the **Companies** page and projects on the **Projects** page. To remove a company, work from the inside out: delete or move its **tasks**, then its **projects**, then the **company**. The default company cannot be deleted.",
      },
    ],
  },
  {
    id: "access",
    title: "Decide who can do what",
    summary: "Give people the right access level.",
    audience: "Admins and Super Users",
    blocks: [
      {
        k: "tree",
        cap: "Which access level?",
        root: {
          ask: "Does the person need to change settings, import data or delete tasks?",
          yes: {
            ask: "Do they need to give access levels and logins?",
            yes: { do: "**Super User**" },
            no: { do: "**Admin**" },
          },
          no: {
            ask: "Do they create tasks, or assign work to others?",
            yes: { do: "**Manager**" },
            no: {
              ask: "Do they update their own tasks?",
              yes: { do: "**Member** (sees all tasks, changes their own)" },
              no: { do: "**Guest** (sees all tasks, changes nothing)" },
            },
          },
        },
      },
      {
        k: "steps",
        items: [
          {
            t: "Open **Settings, Access Control**",
            d: "It explains the five levels and lists everyone with theirs.",
            fig: "t-access-1",
          },
          {
            t: "Change someone's level",
            d: "Press **Open** next to the person. In their form choose the **Access level** and press **Save**. Only a Super User can do this.",
            fig: "m-db-member",
          },
        ],
      },
      { k: "diagram", id: "permissions" },
    ],
  },
  {
    id: "import",
    title: "Import tasks from Excel",
    summary: "Move an existing spreadsheet into Nexus, step by step.",
    audience: "Admins and Super Users",
    blocks: [
      {
        k: "flow",
        cap: "Import in five steps",
        steps: [
          { t: "Prepare", d: "Header row, one task per row.", tone: "start" },
          { t: "Upload", d: "Choose the file." },
          { t: "Map columns", d: "Check the matches." },
          { t: "Map values", d: "Categories, people, statuses…" },
          { t: "Preview, then Import", d: "Nothing is saved before this.", tone: "end" },
        ],
      },
      {
        k: "steps",
        items: [
          {
            t: "Read the instructions and choose your file",
            d: "In **Settings, Data Import**. A column called *Task* is enough; add the others you have.",
            fig: "t-import-1",
          },
          {
            t: "Check the column matches",
            d: "Nexus matches your headings to its fields. Change any that are wrong, or set a field to *Not in file*.",
            fig: "t-import-2",
          },
          {
            t: "Match the values",
            d: "Each distinct category, company, person, priority and status in your file is matched to one in Nexus. Choose an existing one, or create a new one.",
            fig: "t-import-3",
          },
          {
            t: "Preview and import",
            d: "Rows with errors or warnings are listed. When you are happy, click **Import**.",
            fig: "t-import-4",
          },
        ],
      },
      {
        k: "note",
        t: "Importing the same file again adds nothing: existing Task IDs are never overwritten.",
      },
    ],
  },
  ...MODULE_TUTORIALS,
  {
    id: "personalize",
    title: "Make Nexus yours",
    summary:
      "Themes, dark mode, background, tool bar position, icons, and the Dashboard and report cards.",
    blocks: [
      {
        k: "steps",
        items: [
          {
            t: "Pick a theme",
            d: "**Settings, Appearance, Themes**. Light, white, deep colour (dark panel) and dark themes. **White Raised** has white cards that stand out a little; **White Burgundy** also has burgundy text.",
            fig: "t-personalize-1",
          },
          {
            t: "Try the other sections",
            d: "**Background colours**, **Navigation panel position** and **Icon packs**. Opening one section closes the others.",
            fig: "m-appearance-icons",
          },
          {
            t: "See it all together",
            d: "Here: Lagoon Teal theme, Fedora icons, panel on the right.",
            fig: "t-personalize-2",
          },
          {
            t: "Switch to dark mode",
            d: "Click the app icon and name, then use the switch.",
            fig: "t-dark",
          },
          {
            t: "Move the tool bar",
            d: "In the same menu choose **Left**, **Right**, **Top** or **Bottom**.",
            fig: "m-dock-top",
          },
          {
            t: "Pick a card style",
            d: "Open **Settings, Appearance, Dashboard and report cards**. The Dashboard and the reports each have their own style.",
            fig: "m-card-styles",
          },
          {
            t: "Rearrange the cards",
            d: "There, click **Edit dashboard layout** or **Edit reports layout**. Drag the grip to move a card and use the size button to resize it, then press **Done**. **Reset layout and style** puts everything back.",
            fig: "m-reports-layout",
          },
        ],
      },
      {
        k: "tip",
        t: "Your choices are saved on this device only. On another computer you start again with the defaults.",
      },
    ],
  },
  {
    id: "phone",
    title: "Use Nexus on your phone",
    summary: "Install it and work on the move.",
    blocks: [
      {
        k: "flow",
        cap: "Install on a phone",
        steps: [
          { t: "Open Nexus in the browser", tone: "start" },
          { t: "Android: browser menu", d: "Install app / Add to Home screen." },
          { t: "iPhone: Share", d: "Then Add to Home Screen." },
          { t: "Open from the icon", d: "It opens like an app.", tone: "end" },
        ],
      },
      {
        k: "steps",
        items: [
          {
            t: "Open a task",
            d: "Tap a task in the list. **Edit** and **More actions** are at the top; **Update Progress** and **Mark Completed** below.",
            fig: "t-mobile-task",
          },
          {
            t: "Create a task",
            d: "Tap the round **+** in the bottom bar. The form is full screen; **Save task** is at the bottom.",
            fig: "t-mobile-new",
          },
          {
            t: "Search and filter",
            d: "The search and the **Filters** button share the row under the page's name and stay in view as you scroll. The number on **Filters** says how many are in use.",
          },
          {
            t: "Everything else",
            d: "**More** in the bottom bar opens every other page, from Planner & Checks to Settings. Tap the app name in the top bar for your name, dark mode, full screen and Sign out.",
            fig: "m-mobile-more",
          },
        ],
      },
    ],
  },
  {
    id: "troubleshooting",
    title: "Troubleshooting charts",
    summary: "Answer the questions and follow the arrows to the fix.",
    blocks: [
      { k: "h", t: "A quick look-up chart" },
      {
        k: "table",
        head: ["What you see", "Most likely reason", "What to do"],
        rows: [
          [
            "It says **Connecting…** when you open Nexus",
            "The internet is slow or switched off.",
            "Wait, or press **Try now**. Nexus opens by itself when it gets an answer; your data is safe.",
          ],
          [
            "Someone's change does not show on your screen",
            "Screens refresh every 30 seconds, or the time your Super User chose, and wait while you type or have a form open.",
            "Close the form, or open another page: that always loads the newest data.",
          ],
          [
            "You can open a task but not change it",
            "Everyone sees every task, but only its owner, Managers and Admins change it.",
            "Ask the person it is assigned to, or a manager.",
          ],
          [
            "Settings has only a few tabs",
            "Access Control, Data Import, the Audit Log and most of Setup are for Admins and Super Users. Others see only Credentials in Setup.",
            "Ask an administrator, or ask a Super User to change your access level.",
          ],
          [
            "No New Task or Quick Add button",
            "Your access level is Member or Guest.",
            "Ask a Super User for the Manager level if you need to create tasks.",
          ],
          [
            "A task you expected is missing",
            "A filter is on, or its company or project is switched off for you.",
            "Clear the filters; then ask a Super User to check your form in Setup.",
          ],
          [
            "The Company field is greyed out",
            "A project is chosen, and the project sets the company.",
            "Clear the project, or choose a project of the right company.",
          ],
          [
            "Cannot close a task",
            "It has subtasks and you are not the person it is assigned to.",
            "Ask the owner (or an administrator).",
          ],
          [
            "Dashboard shows fewer tasks than All Tasks",
            "The Dashboard filters are set.",
            "Click **Clear** on the Dashboard filters.",
          ],
          [
            '"Open" on a member card is smaller than their open tasks',
            "In Progress is counted on its own.",
            "Open + In Progress = all their open tasks.",
          ],
          [
            "A page such as Attendance or Voice is missing from the menu",
            "A Super User has hidden it for you, or it is for managers or administrators.",
            "Ask a Super User to check your permissions (Team, key).",
          ],
          [
            "A task says it is in quarantine",
            "An administrator has frozen it.",
            "Ask an administrator to restore it.",
          ],
          [
            "Nothing records on the Voice page",
            "The browser may not use the microphone.",
            "Allow the microphone for this site in the browser's settings, then try again.",
          ],
          [
            "Transcribe says you have used today's transcriptions",
            "Each person has a daily limit (10 unless changed).",
            "Try again tomorrow, or ask a Super User to raise it in Settings, Voice & AI.",
          ],
          [
            "No alerts on my phone",
            "Device alerts are off, or Nexus is completely closed.",
            "Open the bell and press **Turn on device alerts**. Keep Nexus open in the background.",
          ],
          [
            "Theme, icons or panel position went back to normal",
            "They are saved per device and browser.",
            "Set them again on this device (Settings, Appearance).",
          ],
        ],
      },
      { k: "h", t: "I cannot sign in" },
      {
        k: "tree",
        root: {
          ask: "Do you already have an account?",
          no: {
            do: "Ask a Super User to press **Create login** in your form in **Settings, Setup, Team Members** and give you the temporary password.",
          },
          yes: {
            ask: "Does the screen say your login is not linked to a team member?",
            yes: {
              do: "Ask an administrator to put your email on your profile (**Setup, Team Members**), then sign in again.",
            },
            no: {
              do: "Check the email and password. If it still fails, ask a Super User to press **Reset password** on your card on the **Team** page.",
            },
          },
        },
      },
      { k: "h", t: "I cannot see a task" },
      {
        k: "tree",
        root: {
          ask: "Are you looking in **My Projects / Tasks** or **Planner & Checks**?",
          yes: {
            do: "Those show only your own work. Open **All Tasks** or **Work Tree** instead.",
          },
          no: {
            ask: "Do filters or a search show as chips above the list?",
            yes: { do: "Click **Clear all**, then check the **All** tab." },
            no: {
              do: "The task may have been deleted (only administrators can still see that). Search for its Task ID in Activity History.",
            },
          },
        },
      },
      { k: "h", t: "I cannot close a task" },
      {
        k: "tree",
        root: {
          ask: "Does the task have subtasks?",
          yes: {
            ask: "Are you the person it is assigned to (or an administrator)?",
            yes: { do: "Use **Mark Completed** or set a closed status." },
            no: { do: "Only the owner (or an administrator) can close it. Ask them." },
          },
          no: {
            ask: "Is it your task, or are you a manager or administrator?",
            yes: {
              do: "Choose **Completed**. **Shifted to MJT** needs an MJT Job ID; **Cancelled** needs a reason.",
            },
            no: { do: "Only its owner or a manager can change it. Ask them." },
          },
        },
      },
      { k: "h", t: "A task will not save" },
      {
        k: "tree",
        root: {
          ask: "Is there a red message under a field?",
          yes: {
            do: "Fill the required fields (title, details, category, company, assigned to, priority, status, due date). A new task cannot be due before today.",
          },
          no: {
            ask: "Does the message mention the company and project?",
            yes: {
              do: "A task in a project must use the project's company. Clear the project or choose another.",
            },
            no: {
              ask: "Does it say you do not have permission or access is read-only?",
              yes: { do: "Your role cannot do that: see *Roles and permissions* in the manual." },
              no: {
                do: "Check your connection and try again. If it keeps failing, tell an administrator the message and the version from **Version & Build**.",
              },
            },
          },
        },
      },
      { k: "h", t: "An import does not work" },
      {
        k: "tree",
        root: {
          ask: "Can you click Choose file?",
          no: { do: "Only Admins and Super Users can import." },
          yes: {
            ask: "Does the preview list errors on rows?",
            yes: {
              do: "Fix the cells named in the list (missing task, bad date) in your file and upload again. Existing Task IDs are skipped, not overwritten.",
            },
            no: {
              ask: "Did an upload stop part-way?",
              yes: {
                do: "Upload the same file again: what was already imported is skipped and the rest is added.",
              },
              no: {
                do: "Check that the sheet has a heading row with a **Task** column, and that the file is .xlsx, .xlsm, .xls or .csv.",
              },
            },
          },
        },
      },
      { k: "h", t: "Nexus looks old, or is not updating" },
      {
        k: "tree",
        root: {
          ask: "Does **Settings, Version & Build, Check for updates** say an update is ready?",
          yes: { do: "Click **Reload** in the message, or close and reopen the app." },
          no: {
            ask: "Are you using the installed app?",
            yes: { do: "Close it completely and reopen it, then check again." },
            no: { do: "Refresh the page with **Ctrl + Shift + R** (or ⌘ + Shift + R)." },
          },
        },
      },
    ],
  },
];
