# Database

The app has two data layers behind one interface (`src/lib/backend.ts`):

| Layer                                | When it is used                                                                                                                      |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| **Supabase** (`backend-supabase.ts`) | Automatically, as soon as the `tasks` table exists in the connected project. Email + password sign-in.                               |
| **Local** (`backend-local.ts`)       | Until then, or if `localStorage["ops.backend"] = "local"`. Data lives in one browser only, with a profile picker instead of a login. |

The app checks once at start-up, so there is nothing to configure: apply the schema and reload.

## Status

**The schema has been applied to the Nexus project's database** (11 tables, row level security on all of them,
21 policies, triggers, the `tasks_v` view, seed data), and a signed-out caller can't run any function.
It was applied directly with SQL, not through Lovable's agent, because the workspace was out of credits. If
Lovable's agent later proposes schema changes, tell it the schema in `docs/database/schema.sql` is already live.

A smoke test on the live database (create a task, close and reopen it, add a progress note, claim the admin
profile, dashboard call) passed, and was rolled back so nothing was left behind.

## What is left to do

1. **Check email + password sign-in is on** in Lovable (Cloud > Users / Auth settings), with sign-ups
   allowed. Turn off "confirm email" while setting up if you want to sign in straight away.
2. **First sign-in.** Open the app, choose "Create an account", and sign in. While no admin is linked yet,
   the app offers "Claim this profile": pick **Ehtisham** or **Sir Munir**. That runs
   `claim_admin('EHT' | 'SM')`, which works only once. After that, admins add everyone else in
   Settings > Team Members.
3. **Adding people.** Put the person's email on their team member row. When they create an account with
   that email, `link_my_account()` links it automatically. A member without an email can still be assigned tasks.
4. **Existing local data.** Local-mode data is not copied to the database. Use Settings > Data Import with
   your Excel workbook to load history into Supabase.

## What was verified

`schema.sql` was loaded into a real Postgres 16, served by PostgREST (the API layer Supabase uses), and the
Supabase backend was run against it with `src/lib/backend-supabase.int.test.ts`: task codes, double-submit
safety, status rules, history, role scoping (admin / user), settings guards, lookups with audit log, and
an all-or-nothing Excel import that adds nothing when repeated.

```bash
PGRST_URL=http://localhost:3100 PGRST_JWT_SECRET=<jwt secret> npx vitest run backend-supabase.int
```

**Not verified against Supabase itself:** the email/password screens and `link_my_account()` (they depend on
Supabase Auth), and the browser UI in database mode. Check those first after switching on.

## Known trade-offs

- Task lists are filtered, sorted and paged **on the server** (`tasks_v`). The dashboard, calendar,
  My Tasks and reports load the visible tasks and aggregate in the browser, with shared tested code.
  Fine for thousands of tasks; if it ever gets slow, move them to RPCs (`dashboard_data` is already provided).
- "Allow due date before raised date" (admin override) only applies to imported tasks in database mode.

## Roles, safeupdate and imports (latest changes)

- **Roles.** See "App Control roles vs functional roles" below.
- **"UPDATE requires a WHERE clause".** The API role loads `safeupdate`, so every `UPDATE`/`DELETE` in functions and triggers needs a `WHERE` (use `where id` on `app_settings`). `src/lib/schema.test.ts` scans `schema.sql` for violations.
- **Imports** are sent in chunks (40 tasks / 150 history rows) because API requests time out after 8 seconds; only the last chunk records the batch and audit entry. If a chunk fails, re-run the same file.
- **Themes** are generated: edit `src/lib/themes.ts`, run `bun run themes`, commit `src/themes.generated.css`. Tests check contrast for every theme.

## App Control roles vs functional roles (2026-12-19)

Two separate settings on each team member:

| Setting                         | Values                                                                    | Meaning                                   |
| ------------------------------- | ------------------------------------------------------------------------- | ----------------------------------------- |
| **App Control role** (`access`) | `super_user`, `admin`, `member`, `guest`                                  | What the person may do in the app         |
| **Functional role** (`role`)    | `director`, `manager`, `executive`, `assistant_manager`, `intern`, `user` | The job; decides what a **Member** can do |

`public.my_tier()` combines them: Super User and Admin work at `admin` tier, Guest is read-only, a Member follows `role_tier(role)` (Director, Manager, Executive, Assistant Manager = `manager`; Intern, User = `user`). The app mirrors this in `effectiveTier` (`src/lib/types.ts`) and `checkMemberChange` (`src/lib/access.ts`); the database enforces it with RLS, `tasks_before_update` and the `guard_team_members` trigger.

- Only a Super User can appoint, change or deactivate Admins and Super Users, and there is always one active Super User with a login.
- Guests see only the tasks assigned to them and cannot create, update or comment (enforced in RLS as well as the UI).
- The migration `migrations/2026-12-19-access-roles.sql` turns the old `admin` job role into Director + Super User, so nobody loses access.
- Apply the migration, then publish the matching app version: an older build does not know the `access` column.

## Responsible To (2026-12-19)

The fixed Responsibility Group (Ehtisham / Sir Munir / Others) is gone. Each team member now has an optional `responsible_to_id` (another team member). The dashboard's ageing table has one row per person others are responsible to, plus "Not set"; the "Assigned to Ehtisham / Sir Munir / Others" cards became one "My Open Tasks" card. `migrations/2026-12-19-responsible-to.sql` copies the old groups across (people in the Ehtisham or Sir Munir group became responsible to EHT or SM), rebuilds `tasks_v` and replaces `dashboard_data`.

## Default company (2026-12-19)

`companies.is_default` marks the one company new tasks and imports start with (kept to exactly one by the `guard_companies` trigger: switching it on elsewhere moves it; the default can't be unset, deactivated or deleted). `app_settings.default_company_id` and `default_assignee_id` are gone: there is no default assignee, and every active team member can be chosen in Assigned To. `migrations/2026-12-19-default-company.sql` carries the old setting across.

## Projects and subtasks (2026-12-20)

- `projects` (name, `company_id`, `assigned_to_id` = project lead, active). `tasks.project_id` is optional; a trigger keeps a task's company equal to its project's company.
- `subtasks` (any number per task, each with an assignee, done/not done). Anyone with a subtask on a task can see the task and add more subtasks for anyone; a subtask is marked done by its assignee, the task's assignee or an admin; whoever added it, the task's assignee or an admin can edit or remove it. A task that has subtasks can only be closed by the person it is assigned to (or an admin). Guests can't add or change anything. Subtask events appear on the task timeline.
- `tasks_v` carries `project_name`, `subtask_total` and `subtask_done`; `dashboard_data` returns `projects` and `subtasks` per member for the member cards.
- Migration: `migrations/2026-12-20-projects-subtasks.sql` (checked against the previous schema on a scratch PostgreSQL).

## The NSGC PMS modules

`migrations/2026-12-24-pms-modules.sql` adds the PMS modules (projects detail, departments, permissions, time, attendance,
evaluations, written reports, management reviews, events, checklists, voice, notifications, quarantine). Apply it once, after
`schema.sql`. `seed.sql` holds the starter rows for a copy whose tables are empty.

`migrations/2026-12-25-pms-part2.sql` comes next: project limits, reminders, voice text and tighter reading rules.

`migrations/2026-12-26-linked-reads.sql` comes next: only linked team members read the reference tables.

`migrations/2026-12-27-repeating-files.sql` comes next: repeating tasks (run hourly by pg_cron where it exists, and by the open app) and task files. Make the private storage bucket `files` (20 MB per file) first.
`migrations/2026-12-28-voice.sql` (voice to several people, transcription) and `migrations/2026-12-29-gemini-limits.sql` (use of Google's limits per model) come next.
