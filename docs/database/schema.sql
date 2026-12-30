-- =====================================================================
-- Nexus — executive operations & task management — Postgres schema (Supabase)
--
-- Mirrors the rules implemented in src/lib/store.ts so the app's local
-- data layer can be swapped for Supabase without changing the UI.
--
-- NOTE: This project is managed by Lovable. Do not drop this file into
-- supabase/migrations/ by hand; ask Lovable to apply it (see
-- docs/database/README.md).
--
-- Business timezone: Asia/Karachi. "Today" is always public.today_pk().
-- =====================================================================

create extension if not exists pg_trgm;

create or replace function public.today_pk() returns date
language sql stable as $$ select (now() at time zone 'Asia/Karachi')::date $$;

-- ---------------------------------------------------------------------
-- Lookup tables
-- ---------------------------------------------------------------------
create table public.companies (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  short_code text not null default '',
  -- exactly one company is the default for new tasks and imports (kept by guard_companies)
  is_default boolean not null default false,
  is_active boolean not null default true,
  sort_order int not null default 0
);
create unique index companies_one_default on public.companies (is_default) where is_default;
create table public.categories (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  icon text not null default 'Briefcase',
  color text not null default '#4388d6',
  is_active boolean not null default true,
  sort_order int not null default 0
);
create table public.priorities (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  rank int not null,                      -- 1 = highest
  color text not null default '#8792a2',
  is_active boolean not null default true
);
create table public.statuses (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  is_closed boolean not null,
  color text not null default '#8792a2',
  sort_order int not null default 0,
  is_active boolean not null default true,
  system_key text unique check (system_key in
    ('not_started','in_progress','pending','waiting','on_hold','completed','shifted_mjt','cancelled'))
);
create table public.team_members (
  id uuid primary key default gen_random_uuid(),
  full_name text not null,
  short_code text not null,
  email text,
  user_id uuid unique references auth.users(id) on delete set null,   -- null = assignable, cannot sign in
  -- functional role: the job someone does. What a Member may do follows from it (see role_tier)
  role text not null default 'user' check (role in ('ceo','coo','managing_director','director','manager','executive','assistant_manager','intern','user')),
  -- App Control role: what someone may do in the app
  access text not null default 'member' check (access in ('super_user','admin','member','guest')),
  -- who this person is responsible to (another team member); drives the dashboard ageing rows
  responsible_to_id uuid references public.team_members(id) on delete set null check (responsible_to_id is null or responsible_to_id <> id),
  is_active boolean not null default true
);
create unique index team_members_name_uq on public.team_members (lower(full_name));
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  company_id uuid not null references public.companies(id),    -- every project belongs to one company
  assigned_to_id uuid references public.team_members(id) on delete set null,   -- the project lead
  is_active boolean not null default true,
  sort_order int not null default 0
);
create index projects_company_idx on public.projects (company_id);
create index projects_assignee_idx on public.projects (assigned_to_id);

create table public.app_settings (
  id boolean primary key default true check (id),                      -- single row
  task_code_prefix text not null default 'T-',
  next_task_number int not null default 1 check (next_task_number >= 1),
  due_soon_days int not null default 7 check (due_soon_days >= 1),
  stale_update_days int not null default 14 check (stale_update_days >= 1),
  long_pending_days int not null default 60 check (long_pending_days >= 1),
  dashboard_preferences jsonb not null default '{}'
);

-- System statuses can be renamed/recoloured but not deleted, and is_closed is locked.
create or replace function public.guard_statuses() returns trigger language plpgsql as $$
begin
  if tg_op = 'DELETE' then
    if old.system_key is not null then raise exception 'System statuses cannot be deleted'; end if;
    return old;
  end if;
  if tg_op = 'UPDATE' and old.system_key is not null then
    if new.is_closed <> old.is_closed then raise exception 'System statuses cannot change between open and closed'; end if;
    new.system_key := old.system_key;
  end if;
  return new;
end $$;
create trigger statuses_guard before update or delete on public.statuses
  for each row execute function public.guard_statuses();


-- Exactly one default company: turning it on elsewhere moves it; the default can't be unset, deactivated or deleted.
create or replace function public.guard_companies() returns trigger
language plpgsql set search_path = public as $$
begin
  if pg_trigger_depth() > 1 then return coalesce(new, old); end if;   -- the move below fires this trigger on the other row
  if tg_op = 'DELETE' then
    if old.is_default then raise exception 'Make another company the default before deleting this one'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' and not new.is_default and not exists (select 1 from public.companies where is_default) then
    new.is_default := true;                                           -- the first company is the default
  end if;
  if new.is_default then
    if not new.is_active then raise exception 'Make another company the default before deactivating this one'; end if;
    update public.companies set is_default = false where is_default and id <> new.id;
  elsif tg_op = 'UPDATE' and old.is_default then
    raise exception 'Choose another company as the default instead';
  end if;
  return new;
end $$;
create trigger companies_guard before insert or update or delete on public.companies
  for each row execute function public.guard_companies();

-- ---------------------------------------------------------------------
-- Current user helpers (SECURITY DEFINER so RLS policies can use them)
-- ---------------------------------------------------------------------
create or replace function public.my_member_id() returns uuid
language sql stable security definer set search_path = public as
$$ select id from public.team_members where user_id = auth.uid() and is_active $$;

create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as
$$ select role from public.team_members where user_id = auth.uid() and is_active $$;

create or replace function public.my_access() returns text
language sql stable security definer set search_path = public as
$$ select access from public.team_members where user_id = auth.uid() and is_active $$;

-- Permission tiers for the functional role. CEO, COO, Managing Director, Director, Manager, Executive and Assistant Manager work at manager level
-- (see every task, create and assign); Intern and User work at user level (own tasks only). Change the mapping here only.
create or replace function public.role_tier(r text) returns text
language sql immutable as $$
  select case r when 'ceo' then 'manager' when 'coo' then 'manager' when 'managing_director' then 'manager'
                when 'director' then 'manager' when 'manager' then 'manager'
                when 'executive' then 'manager' when 'assistant_manager' then 'manager'
                else 'user' end
$$;

-- The tier someone actually works at: Super User and Admin are 'admin', Guest is read-only, a Member follows the functional role.
create or replace function public.my_tier() returns text
language sql stable security definer set search_path = public as $$
  select case m.access when 'super_user' then 'admin' when 'admin' then 'admin' when 'guest' then 'guest'
                       else public.role_tier(m.role) end
    from public.team_members m where m.user_id = auth.uid() and m.is_active
$$;

create or replace function public.is_admin() returns boolean
language sql stable as $$ select coalesce(public.my_tier() = 'admin', false) $$;
create or replace function public.is_super_user() returns boolean
language sql stable as $$ select coalesce(public.my_access() = 'super_user', false) $$;
create or replace function public.is_manager_or_admin() returns boolean
language sql stable as $$ select coalesce(public.my_tier() in ('admin','manager'), false) $$;

-- Only a Super User appoints, changes or deactivates Admins and Super Users; there is always one active Super User with a login.
create or replace function public.guard_team_members() returns trigger
language plpgsql set search_path = public as $$   -- not SECURITY DEFINER: current_user must be the caller's role
declare actor text;
begin
  if current_user in ('authenticated','anon') then
    actor := public.my_access();
    if actor is distinct from 'super_user' then
      if tg_op = 'INSERT' then
        if new.access in ('super_user','admin') then raise exception 'Only a Super User can appoint an Admin or Super User'; end if;
      elsif tg_op = 'DELETE' then
        if old.access in ('super_user','admin') then raise exception 'Only a Super User can remove an Admin or Super User'; end if;
      else
        if old.access = 'super_user' then raise exception 'Only a Super User can change a Super User'; end if;
        if new.access in ('super_user','admin') and new.access is distinct from old.access then
          raise exception 'Only a Super User can appoint an Admin or Super User';
        end if;
        if old.access = 'admin' and (new.access is distinct from old.access or new.is_active is distinct from old.is_active) then
          raise exception 'Only a Super User can change or deactivate an Admin';
        end if;
      end if;
    end if;
  end if;
  if tg_op in ('UPDATE','DELETE') and old.access = 'super_user' and old.is_active and old.user_id is not null
     and (tg_op = 'DELETE' or new.access <> 'super_user' or not new.is_active or new.user_id is null)
     and not exists (select 1 from public.team_members t where t.access = 'super_user' and t.is_active and t.user_id is not null and t.id <> old.id) then
    raise exception 'At least one active Super User with a login is required';
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger team_members_guard before insert or update or delete on public.team_members
  for each row execute function public.guard_team_members();

-- ---------------------------------------------------------------------
-- Tasks
-- ---------------------------------------------------------------------
create table public.tasks (
  id uuid primary key default gen_random_uuid(),
  task_code text not null unique,
  legacy_s_no text,
  title text not null check (length(btrim(title)) > 0),
  details text not null check (length(btrim(details)) > 0),
  category_id uuid not null references public.categories(id),
  company_id uuid not null references public.companies(id),
  project_id uuid references public.projects(id),                 -- optional; its company is the task's company
  assigned_to_id uuid not null references public.team_members(id),
  priority_id uuid not null references public.priorities(id),
  status_id uuid not null references public.statuses(id),
  raised_date date not null default public.today_pk(),
  due_date date,
  closed_on date,
  latest_update text,
  latest_update_at timestamptz,
  latest_update_by uuid references public.team_members(id),
  next_step text,
  mjt_job_id text,
  created_by uuid references public.team_members(id),
  updated_by uuid references public.team_members(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  is_deleted boolean not null default false,
  source text not null default 'app' check (source in ('app','imported')),
  constraint closed_after_raised check (closed_on is null or closed_on >= raised_date)
);
create index tasks_status_idx on public.tasks (status_id);
create index tasks_assignee_idx on public.tasks (assigned_to_id);
create index tasks_category_idx on public.tasks (category_id);
create index tasks_company_idx on public.tasks (company_id);
create index tasks_project_idx on public.tasks (project_id);
create index tasks_due_idx on public.tasks (due_date);
create index tasks_raised_idx on public.tasks (raised_date);
create index tasks_closed_idx on public.tasks (closed_on);
create index tasks_deleted_idx on public.tasks (is_deleted);
create index tasks_search_idx on public.tasks using gin (
  (coalesce(task_code,'') || ' ' || coalesce(title,'') || ' ' || coalesce(details,'') || ' ' ||
   coalesce(latest_update,'') || ' ' || coalesce(mjt_job_id,'') || ' ' || coalesce(legacy_s_no,'')) gin_trgm_ops);

-- Index review: every list/filter/sort the app issues is covered by the indexes above (status, assignee,
-- category, company, due, raised, closed, deleted, trigram search on code/title/details/update/MJT/old S No).
-- These cover the remaining lookups: import history matched by Task ID, account linking by email.
create index tasks_code_lower_idx on public.tasks (lower(task_code));
create index team_members_email_lower_idx on public.team_members (lower(email));

create table public.task_updates (                       -- append-only progress notes
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id),
  note text not null check (length(btrim(note)) > 0),
  update_date timestamptz not null default now(),
  created_by uuid references public.team_members(id),
  source text not null default 'app' check (source in ('app','imported')),
  created_at timestamptz not null default now()
);
create index task_updates_task_idx on public.task_updates (task_id, update_date desc);

-- Subtasks (rules, policies and triggers are further down)
create table public.subtasks (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  title text not null check (length(btrim(title)) > 0),
  assigned_to_id uuid not null references public.team_members(id),
  is_done boolean not null default false,
  done_at timestamptz,
  done_by uuid references public.team_members(id),
  created_by uuid references public.team_members(id),
  created_at timestamptz not null default now(),
  sort_order int not null default 0
);
create index subtasks_task_idx on public.subtasks (task_id);
create index subtasks_assignee_idx on public.subtasks (assigned_to_id) where not is_done;
alter table public.subtasks enable row level security;

create table public.activity_log (                       -- append-only, written by triggers
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id),
  task_code text not null,
  task_title text not null,
  event_type text not null check (event_type in
    ('created','field_changed','status_changed','closed','reopened','progress_added','deleted','imported')),
  field_name text, old_value text, new_value text,
  description text not null,
  occurred_at timestamptz not null default now(),
  actor_id uuid references public.team_members(id),
  source text not null default 'app' check (source in ('app','imported'))
);
create index activity_task_idx on public.activity_log (task_id, occurred_at desc);
create index activity_time_idx on public.activity_log (occurred_at desc);

create table public.audit_log (
  id uuid primary key default gen_random_uuid(),
  entity text not null, entity_id uuid, action text not null,
  old_value jsonb, new_value jsonb,
  actor_id uuid references public.team_members(id),
  occurred_at timestamptz not null default now()
);
create index audit_log_time_idx on public.audit_log (occurred_at desc);
create table public.import_batches (
  id uuid primary key default gen_random_uuid(),
  file_name text not null,
  imported_by uuid references public.team_members(id),
  imported_at timestamptz not null default now(),
  summary jsonb not null default '{}'
);

-- Append-only tables: no UPDATE / DELETE, ever.
create or replace function public.forbid_change() returns trigger language plpgsql as $$
begin raise exception '% is append-only', tg_table_name; end $$;
create trigger task_updates_append_only before update or delete on public.task_updates for each row execute function public.forbid_change();
create trigger activity_log_append_only before update or delete on public.activity_log for each row execute function public.forbid_change();
create trigger audit_log_append_only before update or delete on public.audit_log for each row execute function public.forbid_change();

-- ---------------------------------------------------------------------
-- Task ID generation: row-locked counter, so concurrent saves never collide
-- ---------------------------------------------------------------------
create or replace function public.format_task_code(prefix text, n int) returns text
-- T-001 ... T-999, then T-1000 onwards (lpad alone would TRUNCATE numbers longer than 3 digits)
language sql immutable as $$ select prefix || case when n < 1000 then lpad(n::text, 3, '0') else n::text end $$;

create or replace function public.task_number(code text) returns int
language sql immutable as $$ select coalesce(substring(code from '(\d+)\s*$')::int, 0) $$;

-- Highest numeric suffix in use + keep the counter above it (used after imports too).
create or replace function public.sync_next_task_number() returns void
language plpgsql security definer set search_path = public as $$
begin
  update public.app_settings s
     set next_task_number = greatest(s.next_task_number, coalesce((select max(public.task_number(task_code)) from public.tasks), 0) + 1)
   where s.id;                                                        -- safeupdate: WHERE is required
end $$;

-- ---------------------------------------------------------------------
-- BEFORE INSERT: code, defaults, validation
-- ---------------------------------------------------------------------
create or replace function public.tasks_before_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare s public.app_settings; n int; st public.statuses; me uuid := public.my_member_id();
begin
  if new.task_code is null or new.task_code = '' then
    select * into s from public.app_settings for update;               -- row lock
    n := greatest(s.next_task_number, coalesce((select max(public.task_number(task_code)) from public.tasks), 0) + 1);
    new.task_code := public.format_task_code(s.task_code_prefix, n);
    update public.app_settings set next_task_number = n + 1 where id;   -- safeupdate (Supabase API) rejects an UPDATE without WHERE
  end if;
  select * into st from public.statuses where id = new.status_id;
  new.created_by := coalesce(new.created_by, me);
  new.updated_by := coalesce(new.updated_by, me);
  if new.due_date is not null and new.due_date < new.raised_date and not (new.source = 'imported' and public.is_admin()) then
    raise exception 'Due date cannot be before the raised date';
  end if;
  if st.is_closed then
    new.closed_on := coalesce(new.closed_on, public.today_pk());
  else
    new.closed_on := null;
  end if;
  if st.system_key = 'shifted_mjt' and coalesce(btrim(new.mjt_job_id),'') = '' then
    raise exception 'MJT Job ID is required for Shifted to MJT';
  end if;
  return new;
end $$;
create trigger tasks_bi before insert on public.tasks for each row execute function public.tasks_before_insert();

-- ---------------------------------------------------------------------
-- BEFORE UPDATE: guards + status logic
-- ---------------------------------------------------------------------
create or replace function public.tasks_before_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare so public.statuses; sn public.statuses; me uuid := public.my_member_id(); r text := public.my_role(); tier text := public.my_tier();
begin
  if new.task_code <> old.task_code then raise exception 'Task ID cannot be changed'; end if;
  if r is null and current_user not in ('postgres','service_role') then raise exception 'Not signed in'; end if;
  if tier = 'guest' then raise exception 'Guests have read-only access'; end if;
  if tier = 'user' then
    if new.assigned_to_id <> old.assigned_to_id then raise exception 'You cannot reassign tasks'; end if;
    if new.is_deleted <> old.is_deleted then raise exception 'Only an admin can delete tasks'; end if;
  elsif tier = 'manager' and new.is_deleted <> old.is_deleted then
    raise exception 'Only an admin can delete tasks';
  end if;

  select * into so from public.statuses where id = old.status_id;
  select * into sn from public.statuses where id = new.status_id;
  if new.status_id <> old.status_id then
    if sn.system_key = 'shifted_mjt' and coalesce(btrim(new.mjt_job_id),'') = '' then
      raise exception 'MJT Job ID is required for Shifted to MJT';
    end if;
    if not so.is_closed and sn.is_closed then
      -- only an admin may supply a different (backdated) closed date
      if new.closed_on is not null and new.closed_on <> public.today_pk() and not public.is_admin() then
        raise exception 'Only an admin can backdate a closure';
      end if;
      new.closed_on := coalesce(new.closed_on, public.today_pk());
    elsif so.is_closed and not sn.is_closed then
      new.closed_on := null;                                       -- reopened: ageing resumes from raised_date
    else
      new.closed_on := old.closed_on;                              -- closed -> other closed keeps the date
    end if;
  else
    new.closed_on := old.closed_on;
  end if;
  if new.due_date is distinct from old.due_date and new.due_date < new.raised_date
     and not (public.is_admin() and new.source = 'imported') then
    raise exception 'Due date cannot be before the raised date';
  end if;
  new.updated_at := now();
  new.updated_by := coalesce(me, new.updated_by);
  return new;
end $$;
create trigger tasks_bu before update on public.tasks for each row execute function public.tasks_before_update();

-- ---------------------------------------------------------------------
-- Activity logging
-- ---------------------------------------------------------------------
create or replace function public.log_val(field text, v text) returns text
language plpgsql stable security definer set search_path = public as $$
begin
  if v is null or v = '' then return '—'; end if;
  return case field
    when 'category_id' then (select name from public.categories where id = v::uuid)
    when 'company_id' then (select name from public.companies where id = v::uuid)
    when 'project_id' then (select name from public.projects where id = v::uuid)
    when 'assigned_to_id' then (select full_name from public.team_members where id = v::uuid)
    when 'priority_id' then (select name from public.priorities where id = v::uuid)
    when 'status_id' then (select name from public.statuses where id = v::uuid)
    when 'due_date' then to_char(v::date, 'DD-Mon-YYYY')
    else v end;
end $$;

create or replace function public.log_event(t public.tasks, ev text, descr text, fld text, o text, n text, src text default 'app', at timestamptz default now())
returns void language sql security definer set search_path = public as $$
  insert into public.activity_log(task_id, task_code, task_title, event_type, field_name, old_value, new_value, description, occurred_at, actor_id, source)
  values (t.id, t.task_code, t.title, ev, fld, o, n, descr, at, coalesce(public.my_member_id(), t.updated_by), src);
$$;

create or replace function public.tasks_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if new.source = 'imported' then
    perform public.log_event(new, 'imported', 'Imported', null, null, null, 'imported');
  else
    perform public.log_event(new, 'created', 'Task created', null, null, null);
  end if;
  return null;
end $$;
create trigger tasks_ai after insert on public.tasks for each row execute function public.tasks_after_insert();

create or replace function public.tasks_after_update() returns trigger
language plpgsql security definer set search_path = public as $$
declare so public.statuses; sn public.statuses; o text; n text;
  f text; lbl text;
  fields text[] := array['title','details','category_id','company_id','project_id','assigned_to_id','priority_id','status_id','due_date','next_step','mjt_job_id'];
  labels text[] := array['Title','Details','Category','Company','Project','Assigned To','Priority','Status','Due Date','Next Step','MJT Job ID'];
  i int; ov text; nv text;
begin
  if new.is_deleted and not old.is_deleted then
    perform public.log_event(new, 'deleted', 'Task deleted', null, null, null);
  end if;
  for i in 1..array_length(fields, 1) loop
    f := fields[i]; lbl := labels[i];
    execute format('select ($1).%I::text, ($2).%I::text', f, f) into ov, nv using old, new;
    if ov is distinct from nv then
      o := public.log_val(f, ov); n := public.log_val(f, nv);
      if f = 'status_id' then
        select * into so from public.statuses where id = old.status_id;
        select * into sn from public.statuses where id = new.status_id;
        if not so.is_closed and sn.is_closed then
          perform public.log_event(new, 'closed', 'Closed: ' || o || ' → ' || n, lbl, o, n);
        elsif so.is_closed and not sn.is_closed then
          perform public.log_event(new, 'reopened',
            'Reopened: ' || o || ' → ' || n || ' (was closed on ' || to_char(old.closed_on, 'DD-Mon-YYYY') || ')',
            lbl, to_char(old.closed_on, 'DD-Mon-YYYY'), n);
        else
          perform public.log_event(new, 'status_changed', 'Status: ' || o || ' → ' || n, lbl, o, n);
        end if;
      else
        perform public.log_event(new, 'field_changed', lbl || ': ' || o || ' → ' || n, lbl, o, n);
      end if;
    end if;
  end loop;
  return null;
end $$;
create trigger tasks_au after update on public.tasks for each row execute function public.tasks_after_update();

-- Progress notes: copy newest to the task and log it.
create or replace function public.task_updates_after_insert() returns trigger
language plpgsql security definer set search_path = public as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id = new.task_id;
  update public.tasks
     set latest_update = new.note, latest_update_at = new.update_date, latest_update_by = new.created_by
   where id = new.task_id and (latest_update_at is null or new.update_date >= latest_update_at);
  perform public.log_event(t, 'progress_added', new.note, null, null, null, new.source, new.update_date);
  return null;
end $$;
create trigger task_updates_ai after insert on public.task_updates for each row execute function public.task_updates_after_insert();

-- ---------------------------------------------------------------------
-- Derived fields: tasks_v (never stored). Every screen and report reads this.
-- ---------------------------------------------------------------------
create or replace view public.tasks_v with (security_invoker = true) as
select
  t.*,
  public.task_number(t.task_code) as task_no,
  case when st.is_closed then 'Closed' else 'Open' end as state,
  greatest(0, coalesce(t.closed_on, public.today_pk()) - t.raised_date) as days_open,
  case
    when st.is_closed then 'Closed'
    when t.due_date is null then 'Set Due Date'
    when t.due_date < public.today_pk() then 'Overdue'
    when t.due_date <= public.today_pk() + s.due_soon_days then 'Due This Week'
    else 'On Track'
  end as flag,
  case when st.is_closed then null
       when greatest(0, public.today_pk() - t.raised_date) <= 7 then '0-7'
       when greatest(0, public.today_pk() - t.raised_date) <= 30 then '8-30'
       when greatest(0, public.today_pk() - t.raised_date) <= 60 then '31-60'
       when greatest(0, public.today_pk() - t.raised_date) <= 90 then '61-90'
       else '90+' end as ageing_band,
  pj.name as project_name,
  (select count(*) from public.subtasks x where x.task_id = t.id)::int as subtask_total,
  (select count(*) from public.subtasks x where x.task_id = t.id and x.is_done)::int as subtask_done,
  a.responsible_to_id, rt.full_name as responsible_to_name,
  a.full_name as assignee_name, a.short_code as assignee_code,
  c.name as category_name, co.name as company_name, p.name as priority_name, p.rank as priority_rank,
  st.name as status_name, st.is_closed as status_closed, st.system_key as status_key,
  (not st.is_closed and (coalesce(t.latest_update_at, t.created_at) at time zone 'Asia/Karachi')::date < public.today_pk() - s.stale_update_days) as is_stale,
  (not st.is_closed and greatest(0, public.today_pk() - t.raised_date) > s.long_pending_days) as is_long_pending,
  case
    when st.is_closed then 5
    when t.due_date < public.today_pk() then 1
    when t.due_date is not null and t.due_date <= public.today_pk() + s.due_soon_days then 2
    when p.rank = 1 then 3
    else 4 end as sort_rank
from public.tasks t
join public.statuses st on st.id = t.status_id
join public.categories c on c.id = t.category_id
join public.companies co on co.id = t.company_id
join public.team_members a on a.id = t.assigned_to_id
left join public.team_members rt on rt.id = a.responsible_to_id
left join public.projects pj on pj.id = t.project_id
join public.priorities p on p.id = t.priority_id
cross join public.app_settings s
where not t.is_deleted;
-- Default list order: sort_rank, due_date asc nulls last, priority_rank, task_code.

-- ---------------------------------------------------------------------
-- Atomic status change (the app calls this; cancel needs a reason, MJT needs a job id)
-- ---------------------------------------------------------------------
create or replace function public.change_task_status(p_task uuid, p_status uuid, p_mjt text default null, p_reason text default null, p_closed_on date default null)
returns public.tasks language plpgsql security invoker set search_path = public as $$
declare st public.statuses; t public.tasks;
begin
  select * into st from public.statuses where id = p_status;
  if st.system_key = 'cancelled' and coalesce(btrim(p_reason),'') = '' then raise exception 'A reason is required to cancel a task'; end if;
  update public.tasks set status_id = p_status,
         mjt_job_id = coalesce(nullif(btrim(p_mjt),''), mjt_job_id),
         closed_on = case when st.is_closed then p_closed_on else null end
   where id = p_task returning * into t;
  if not found then raise exception 'Task not found'; end if;
  if st.system_key = 'cancelled' then
    insert into public.task_updates(task_id, note, created_by) values (p_task, 'Cancelled: ' || btrim(p_reason), public.my_member_id());
  end if;
  return t;
end $$;

-- ---------------------------------------------------------------------
-- Dashboard aggregate (one call). p keys: company, assignee, category, priority, statuses[], date_field, from, to
-- ---------------------------------------------------------------------
create or replace function public.dashboard_data(p jsonb default '{}')
returns jsonb language sql stable security invoker set search_path = public as $$
  with prm as (
    select coalesce(p->>'date_field', 'raised') as df,
           nullif(p->>'from','')::date as d_from, nullif(p->>'to','')::date as d_to,
           public.today_pk() as today
  ),
  d as (
    select v.* from public.tasks_v v, prm
     where (p->>'company'  is null or v.company_id  = (p->>'company')::uuid)
       and (p->>'assignee' is null or v.assigned_to_id = (p->>'assignee')::uuid)
       and (p->>'category' is null or v.category_id = (p->>'category')::uuid)
       and (p->>'priority' is null or v.priority_id = (p->>'priority')::uuid)
       and (p->'statuses' is null or jsonb_array_length(p->'statuses') = 0
            or v.status_id::text in (select jsonb_array_elements_text(p->'statuses')))
       and (prm.d_from is null or (case prm.df when 'due' then v.due_date when 'closed' then v.closed_on else v.raised_date end) >= prm.d_from)
       and (prm.d_to   is null or (case prm.df when 'due' then v.due_date when 'closed' then v.closed_on else v.raised_date end) <= prm.d_to)
  ),
  att(key, task_id, task_code, title, assignee_code, figure, rn, cnt) as (
    select k, task_id, task_code, title, assignee_code, figure, row_number() over (partition by k order by o), count(*) over (partition by k)
      from (
        select 'overdue' k, id, task_code, title, assignee_code, (public.today_pk() - due_date)::text || 'd overdue' figure, due_date::text o from d where flag = 'Overdue'
        union all select 'dueSoon', id, task_code, title, assignee_code,
                         case when due_date = public.today_pk() then 'due today' else 'due ' || to_char(due_date, 'DD-MM') end, due_date::text from d where flag = 'Due This Week'
        union all select 'highOpen', id, task_code, title, assignee_code, flag, task_code from d where state = 'Open' and priority_rank = 1
        union all select 'noDue', id, task_code, title, assignee_code, days_open::text || 'd open', lpad((100000 - days_open)::text, 6, '0') from d where flag = 'Set Due Date'
        union all select 'stale', id, task_code, title, assignee_code,
                         (public.today_pk() - (coalesce(latest_update_at, created_at) at time zone 'Asia/Karachi')::date)::text || 'd quiet', coalesce(latest_update_at, created_at)::text from d where is_stale
        union all select 'longPending', id, task_code, title, assignee_code, days_open::text || 'd open', lpad((100000 - days_open)::text, 6, '0') from d where is_long_pending
      ) u(k, task_id, task_code, title, assignee_code, figure, o)
  )
  select jsonb_build_object(
    'kpis', (select jsonb_build_object(
      'open', count(*) filter (where state = 'Open'),
      'mine', count(*) filter (where state = 'Open' and assigned_to_id = public.my_member_id()),
      'overdue', count(*) filter (where flag = 'Overdue'),
      'noDue', count(*) filter (where flag = 'Set Due Date'),
      'closed30', count(*) filter (where state = 'Closed' and closed_on >= public.today_pk() - 30),
      'closedAll', count(*) filter (where state = 'Closed')) from d),
    'members', (select coalesce(jsonb_agg(jsonb_build_object('id', m.id,
        'open', (select count(*) from d where d.assigned_to_id = m.id and d.state = 'Open' and d.status_key is distinct from 'in_progress'),
        'inProgress', (select count(*) from d where d.assigned_to_id = m.id and d.state = 'Open' and d.status_key = 'in_progress'),
        'closed', (select count(*) from d where d.assigned_to_id = m.id and d.state = 'Closed'),
        'projects', (select count(*) from public.projects pj where pj.assigned_to_id = m.id and pj.is_active),
        'subtasks', (select count(*) from public.subtasks sb where sb.assigned_to_id = m.id and not sb.is_done))), '[]')
      from public.team_members m where m.is_active),
    'companies', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id,
        'open', (select count(*) from d where d.company_id = c.id and d.state = 'Open' and d.status_key is distinct from 'in_progress'),
        'inProgress', (select count(*) from d where d.company_id = c.id and d.state = 'Open' and d.status_key = 'in_progress'),
        'closed', (select count(*) from d where d.company_id = c.id and d.state = 'Closed'),
        'overdue', (select count(*) from d where d.company_id = c.id and d.flag = 'Overdue'))), '[]')
      from public.companies c where c.is_active),
    'projects', (select coalesce(jsonb_agg(jsonb_build_object('id', j.id,
        'open', (select count(*) from d where d.project_id = j.id and d.state = 'Open' and d.status_key is distinct from 'in_progress'),
        'inProgress', (select count(*) from d where d.project_id = j.id and d.state = 'Open' and d.status_key = 'in_progress'),
        'closed', (select count(*) from d where d.project_id = j.id and d.state = 'Closed'),
        'overdue', (select count(*) from d where d.project_id = j.id and d.flag = 'Overdue'))), '[]')
      from public.projects j where j.is_active),
    'categories', (select coalesce(jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name,
        'open', (select count(*) from d where d.category_id = c.id and d.state = 'Open'),
        'closed', (select count(*) from d where d.category_id = c.id and d.state = 'Closed')) order by c.sort_order), '[]')
      from public.categories c where c.is_active),
    'ageing', (select coalesce(jsonb_agg(to_jsonb(a) order by a.o, a."group"), '[]') from (
      select g.name as "group", g.rid as id, g.o,
             count(*) filter (where d.ageing_band = '0-7')   as "0-7",   count(*) filter (where d.ageing_band = '8-30')  as "8-30",
             count(*) filter (where d.ageing_band = '31-60') as "31-60", count(*) filter (where d.ageing_band = '61-90') as "61-90",
             count(*) filter (where d.ageing_band = '90+')   as "90+",   count(d.id) as total
        from (select m.id as rid, m.full_name as name, 1 as o from public.team_members m
               where m.is_active and exists (select 1 from public.team_members x where x.is_active and x.responsible_to_id = m.id)
              union all select null::uuid, 'Not set', 2) g
        left join d on d.state = 'Open' and d.responsible_to_id is not distinct from g.rid
       group by g.rid, g.name, g.o
      having g.rid is not null or count(d.id) > 0 or not exists (select 1 from public.team_members x where x.is_active and x.responsible_to_id is not null)) a),
    'attention', (select coalesce(jsonb_object_agg(k, jsonb_build_object('count', cnt, 'items', items)), '{}') from (
      select key as k, max(cnt) as cnt,
             jsonb_agg(jsonb_build_object('id', task_id, 'code', task_code, 'title', title, 'assignee', assignee_code, 'figure', figure) order by rn) filter (where rn <= 5) as items
        from att group by key) x)
  );
$$;
-- The remaining attention lists and the report_* aggregates are plain selects over tasks_v
-- (group by category_id / company_id / assigned_to_id / priority_id / date_trunc('month', ...)).


-- ---------------------------------------------------------------------
-- Settings guard: the next task number can only go up, and never to a number already used
-- ---------------------------------------------------------------------
create or replace function public.guard_app_settings() returns trigger
language plpgsql security definer set search_path = public as $$
declare mx int;
begin
  select coalesce(max(public.task_number(task_code)), 0) into mx from public.tasks;
  if new.next_task_number < old.next_task_number then raise exception 'Next task number can only go up'; end if;
  if new.next_task_number < mx + 1 then raise exception 'Next task number cannot be lower than %', mx + 1; end if;
  return new;
end $$;
create trigger app_settings_guard before update on public.app_settings for each row execute function public.guard_app_settings();

create or replace function public.max_task_number() returns int
language sql stable security definer set search_path = public as
$$ select coalesce(max(public.task_number(task_code)), 0) from public.tasks $$;

-- ---------------------------------------------------------------------
-- Excel import: each call is one all-or-nothing transaction. p = {file_name, tasks[], history[], summary, record?}
--   tasks[]:   {task_code?, legacy_s_no, title, details, *_id, raised_date, due_date, closed_on, next_step, mjt_job_id, updates[{date,note}]}
--   history[]: {code, date, note}  (linked by Task ID; duplicates are skipped, so re-running adds nothing)
-- ---------------------------------------------------------------------
create or replace function public.import_batch(p jsonb) returns jsonb
language plpgsql security invoker set search_path = public as $$
declare t jsonb; u jsonb; h jsonb; tid uuid; n_tasks int := 0; n_hist int := 0; me uuid := public.my_member_id();
begin
  if not public.is_admin() then raise exception 'Only an admin can import data'; end if;
  for t in select * from jsonb_array_elements(coalesce(p->'tasks', '[]')) loop
    insert into public.tasks (task_code, legacy_s_no, title, details, category_id, company_id, assigned_to_id, priority_id, status_id,
                              raised_date, due_date, closed_on, next_step, mjt_job_id, source, created_at, created_by, updated_by)
    values (nullif(t->>'task_code', ''), nullif(t->>'legacy_s_no', ''), t->>'title', t->>'details',
            (t->>'category_id')::uuid, (t->>'company_id')::uuid, (t->>'assigned_to_id')::uuid, (t->>'priority_id')::uuid, (t->>'status_id')::uuid,
            (t->>'raised_date')::date, nullif(t->>'due_date', '')::date, nullif(t->>'closed_on', '')::date,
            nullif(t->>'next_step', ''), nullif(t->>'mjt_job_id', ''), 'imported',
            ((t->>'raised_date')::date + time '07:00') at time zone 'UTC', me, me)
    returning id into tid;
    n_tasks := n_tasks + 1;
    for u in select * from jsonb_array_elements(coalesce(t->'updates', '[]')) loop
      insert into public.task_updates (task_id, note, update_date, created_by, source)
      values (tid, u->>'note', ((u->>'date')::date + time '07:00') at time zone 'UTC', me, 'imported');
    end loop;
  end loop;
  for h in select * from jsonb_array_elements(coalesce(p->'history', '[]')) loop
    select id into tid from public.tasks where lower(task_code) = lower(h->>'code');
    if tid is not null and not exists (
      select 1 from public.task_updates x
       where x.task_id = tid and x.note = h->>'note' and (x.update_date at time zone 'UTC')::date = (h->>'date')::date) then
      insert into public.task_updates (task_id, note, update_date, created_by, source)
      values (tid, h->>'note', ((h->>'date')::date + time '07:00') at time zone 'UTC', me, 'imported');
      n_hist := n_hist + 1;
    end if;
  end loop;
  perform public.sync_next_task_number();
  -- A big file is sent in several calls (API connections time out after 8 seconds); only the last call records the batch.
  if coalesce((p->>'record')::boolean, true) then
    insert into public.import_batches (file_name, imported_by, summary) values (p->>'file_name', me, coalesce(p->'summary', '{}'));
    insert into public.audit_log (entity, action, new_value, actor_id)
      values ('import', 'import', jsonb_build_object('file', p->>'file_name', 'tasks', coalesce((p->'summary'->>'imported')::int, n_tasks)), me);
  end if;
  return jsonb_build_object('imported', n_tasks, 'history', n_hist);
end $$;

-- ---------------------------------------------------------------------
-- First-run bootstrap: while NO active admin can sign in yet, the first signed-in user may claim
-- one of the seeded admin profiles (EHT / SM). After that this function refuses.
-- ---------------------------------------------------------------------
create or replace function public.claim_admin(p_short_code text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  if exists (select 1 from public.team_members where access = 'super_user' and is_active and user_id is not null) then
    raise exception 'A Super User is already set up. Ask them to link your account.';
  end if;
  update public.team_members set user_id = auth.uid(),
         email = coalesce(email, (select email from auth.users where id = auth.uid()))
   where upper(short_code) = upper(p_short_code) and access = 'super_user' and user_id is null;
  if not found then raise exception 'No unlinked starter profile with code %', p_short_code; end if;
end $$;

-- ---------------------------------------------------------------------
-- Row Level Security
-- ---------------------------------------------------------------------
alter table public.companies enable row level security;
alter table public.projects enable row level security;
alter table public.categories enable row level security;
alter table public.priorities enable row level security;
alter table public.statuses enable row level security;
alter table public.team_members enable row level security;
alter table public.app_settings enable row level security;
alter table public.tasks enable row level security;
alter table public.task_updates enable row level security;
alter table public.activity_log enable row level security;
alter table public.audit_log enable row level security;
alter table public.import_batches enable row level security;

-- Lookups: any signed-in user reads; only admins write.
do $$ declare t text; begin
  foreach t in array array['companies','projects','categories','priorities','statuses','team_members','app_settings'] loop
    execute format('create policy %I on public.%I for select to authenticated using (true)', t || '_read', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t || '_admin', t);
  end loop;
end $$;


-- ---------------------------------------------------------------------
-- Subtasks: any number per task, each with its own assignee. A subtask's assignee can add further subtasks
-- (to anyone); a task that has subtasks can only be closed by the person it is assigned to (or an admin).
-- ---------------------------------------------------------------------

-- Helpers (SECURITY DEFINER so policies can ask about tasks and subtasks without recursion)
create or replace function public.has_subtask_on(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.subtasks s where s.task_id = tid and s.assigned_to_id = public.my_member_id())
$$;
create or replace function public.task_assignee(tid uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select assigned_to_id from public.tasks where id = tid
$$;
create or replace function public.can_see_task(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tasks t where t.id = tid and (
    public.is_manager_or_admin() or t.assigned_to_id = public.my_member_id()))
  or public.has_subtask_on(tid)
$$;
create or replace function public.can_add_subtask(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_tier() <> 'guest' and exists (select 1 from public.tasks t where t.id = tid and not t.is_deleted and (
    public.is_manager_or_admin() or t.assigned_to_id = public.my_member_id() or public.has_subtask_on(tid)))
$$;

create policy subtasks_read on public.subtasks for select to authenticated
  using (public.can_see_task(task_id) or assigned_to_id = public.my_member_id());
create policy subtasks_insert on public.subtasks for insert to authenticated
  with check (created_by = public.my_member_id() and public.can_add_subtask(task_id));
create policy subtasks_update on public.subtasks for update to authenticated
  using (public.my_tier() <> 'guest' and (public.is_admin() or assigned_to_id = public.my_member_id()
         or created_by = public.my_member_id() or public.task_assignee(task_id) = public.my_member_id()))
  with check (public.my_tier() <> 'guest');
create policy subtasks_delete on public.subtasks for delete to authenticated
  using (public.my_tier() <> 'guest' and (public.is_admin() or created_by = public.my_member_id()
         or public.task_assignee(task_id) = public.my_member_id()));

-- Who may change what: done / not done = the subtask's assignee, the task's assignee or an admin;
-- title and assignee = whoever added it, the task's assignee or an admin.
create or replace function public.subtasks_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare me uuid := public.my_member_id(); ta uuid := public.task_assignee(new.task_id); adm boolean := public.is_admin();
begin
  if tg_op = 'INSERT' then
    new.created_by := coalesce(new.created_by, me);
    return new;
  end if;
  if new.task_id <> old.task_id then raise exception 'A subtask cannot move to another task'; end if;
  if new.is_done is distinct from old.is_done then
    if not (adm or me = old.assigned_to_id or me = ta) then
      raise exception 'Only the person it is assigned to, the task owner or an admin can mark a subtask done';
    end if;
    new.done_at := case when new.is_done then now() else null end;
    new.done_by := case when new.is_done then me else null end;
  end if;
  if new.title is distinct from old.title or new.assigned_to_id is distinct from old.assigned_to_id then
    if not (adm or me = old.created_by or me = ta) then
      raise exception 'Only whoever added the subtask, the task owner or an admin can change it';
    end if;
  end if;
  return new;
end $$;
create trigger subtasks_bi before insert or update on public.subtasks for each row execute function public.subtasks_guard();

-- Timeline entries
create or replace function public.subtasks_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare t public.tasks; who text;
begin
  select * into t from public.tasks where id = coalesce(new.task_id, old.task_id);
  if t.id is null then return null; end if;
  if tg_op = 'INSERT' then
    select full_name into who from public.team_members where id = new.assigned_to_id;
    perform public.log_event(t, 'field_changed', 'Subtask added: ' || new.title || ' → ' || coalesce(who, '—'), 'Subtask', null, new.title);
  elsif tg_op = 'UPDATE' and new.is_done is distinct from old.is_done then
    perform public.log_event(t, 'field_changed', case when new.is_done then 'Subtask done: ' else 'Subtask reopened: ' end || new.title,
                             'Subtask', case when new.is_done then 'Open' else 'Done' end, case when new.is_done then 'Done' else 'Open' end);
  elsif tg_op = 'UPDATE' and new.assigned_to_id is distinct from old.assigned_to_id then
    select full_name into who from public.team_members where id = new.assigned_to_id;
    perform public.log_event(t, 'field_changed', 'Subtask reassigned: ' || new.title || ' → ' || coalesce(who, '—'), 'Subtask', null, who);
  elsif tg_op = 'DELETE' then
    perform public.log_event(t, 'field_changed', 'Subtask removed: ' || old.title, 'Subtask', old.title, null);
  end if;
  return null;
end $$;
create trigger subtasks_ai after insert or update or delete on public.subtasks for each row execute function public.subtasks_log();

-- A task that has subtasks is closed only by the person it is assigned to (or an admin).
create or replace function public.guard_task_close() returns trigger
language plpgsql set search_path = public as $$
declare so public.statuses; sn public.statuses;
begin
  if new.status_id is distinct from old.status_id then
    select * into so from public.statuses where id = old.status_id;
    select * into sn from public.statuses where id = new.status_id;
    if sn.is_closed and not so.is_closed and exists (select 1 from public.subtasks where task_id = new.id)
       and not (public.is_admin() or public.my_member_id() = old.assigned_to_id or current_user not in ('authenticated','anon')) then
      raise exception 'Only the person this task is assigned to can close it, because it has subtasks';
    end if;
  end if;
  return new;
end $$;
create trigger tasks_close_rule before update on public.tasks for each row execute function public.guard_task_close();


-- A task linked to a project always carries that project's company.
create or replace function public.tasks_project_check() returns trigger
language plpgsql set search_path = public as $$
declare pc uuid;
begin
  if new.project_id is not null then
    select company_id into pc from public.projects where id = new.project_id;
    if pc is distinct from new.company_id then raise exception 'The task''s company must be the project''s company'; end if;
  end if;
  return new;
end $$;
create trigger tasks_project_chk before insert or update on public.tasks for each row execute function public.tasks_project_check();

-- A deleted task stays in the database (its history is kept), so it must not hold on to a project or company for ever.
-- Deleting the project unlinks its deleted tasks; deleting the company hands them to the default company.
-- Tasks that are not deleted still block both.
create or replace function public.release_deleted_tasks() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'projects' then
    update public.tasks set project_id = null where project_id = old.id and is_deleted;
  elsif not exists (select 1 from public.projects where company_id = old.id)
    and not exists (select 1 from public.tasks where company_id = old.id and not is_deleted) then
    update public.tasks set company_id = (select id from public.companies where is_default)
     where company_id = old.id and is_deleted;
  end if;
  return old;
end $$;
create trigger projects_release_tasks before delete on public.projects for each row execute function public.release_deleted_tasks();
create trigger companies_release_tasks before delete on public.companies for each row execute function public.release_deleted_tasks();

create policy tasks_read on public.tasks for select to authenticated
  using (public.is_admin() or (not is_deleted and (public.is_manager_or_admin() or assigned_to_id = public.my_member_id() or public.has_subtask_on(id))));
create policy tasks_insert on public.tasks for insert to authenticated with check (public.is_manager_or_admin());
create policy tasks_update on public.tasks for update to authenticated
  using (public.my_tier() <> 'guest' and (public.is_manager_or_admin() or assigned_to_id = public.my_member_id()))
  with check (public.my_tier() <> 'guest' and (public.is_manager_or_admin() or assigned_to_id = public.my_member_id()));
-- no DELETE policy: tasks are soft-deleted (is_deleted) by admins only.

create policy task_updates_read on public.task_updates for select to authenticated using (public.can_see_task(task_id));
create policy task_updates_insert on public.task_updates for insert to authenticated
  with check (public.can_see_task(task_id) and created_by = public.my_member_id() and public.my_tier() <> 'guest');
create policy activity_read on public.activity_log for select to authenticated using (public.can_see_task(task_id) or public.is_admin());
create policy audit_admin on public.audit_log for select to authenticated using (public.is_admin());
create policy audit_insert on public.audit_log for insert to authenticated with check (public.is_admin());
create policy import_admin on public.import_batches for all to authenticated using (public.is_admin()) with check (public.is_admin());

-- ---------------------------------------------------------------------
-- Seed data
-- ---------------------------------------------------------------------
insert into public.priorities (name, rank, color) values ('High',1,'#d9534f'),('Medium',2,'#d99a35'),('Low',3,'#8792a2');
insert into public.statuses (name, is_closed, color, sort_order, system_key) values
  ('Not Started', false, '#8792a2', 1, 'not_started'), ('In Progress', false, '#4388d6', 2, 'in_progress'),
  ('Pending', false, '#d99a35', 3, 'pending'), ('Waiting on Others', false, '#d99a35', 4, 'waiting'),
  ('On Hold', false, '#8792a2', 5, 'on_hold'), ('Completed', true, '#26966f', 6, 'completed'),
  ('Shifted to MJT', true, '#8792a2', 7, 'shifted_mjt'), ('Cancelled', true, '#8792a2', 8, 'cancelled');
insert into public.categories (name, icon, color, sort_order) values
  ('Admin & Ops','Briefcase','#4388d6',1), ('Branding & Marketing','Megaphone','#d99a35',2),
  ('Sales & Reports','TrendingUp','#26966f',3), ('Finance & Bills','Wallet','#344b68',4),
  ('IT & Systems','Monitor','#8792a2',5), ('HR & Team','Users','#4388d6',6), ('Reminders','Bell','#d9534f',7);
insert into public.companies (name, short_code, sort_order, is_default) values ('Default Company','DEF',1,true);
insert into public.team_members (full_name, short_code, role, access) values
  ('Ehtisham','EHT','director','super_user'), ('Sir Munir','SM','director','super_user');
insert into public.app_settings default values;

-- First sign-in: link the auth user to the seeded/invited team member with the same email.
create or replace function public.link_my_account() returns void
language sql security definer set search_path = public as $$
  update public.team_members m set user_id = auth.uid()
   where m.user_id is null and lower(m.email) = lower((select email from auth.users where id = auth.uid()));
$$;

-- ---------------------------------------------------------------------
-- Function privileges. Supabase makes functions callable by everyone by default.
-- Signed-out callers get nothing; internal helpers and trigger functions are database-only.
-- ---------------------------------------------------------------------
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig, p.proname
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public'
       and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('revoke execute on function %s from public, anon', r.sig);
    if r.proname in ('log_event','log_val','guard_statuses','forbid_change','tasks_before_insert','tasks_before_update',
                     'tasks_after_insert','tasks_after_update','task_updates_after_insert','guard_app_settings','guard_team_members','guard_companies','tasks_project_check','release_deleted_tasks','subtasks_guard','subtasks_log','guard_task_close') then
      execute format('revoke execute on function %s from authenticated', r.sig);
    else
      execute format('grant execute on function %s to authenticated', r.sig);
    end if;
  end loop;
end $$;
