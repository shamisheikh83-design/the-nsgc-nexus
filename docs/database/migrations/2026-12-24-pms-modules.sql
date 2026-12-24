-- The NSGC Nexus: PMS modules on top of the Nexus schema.
-- Needs docs/database/schema.sql first. Rules live here (RLS, triggers, functions); the screens only mirror them.

-- ---------------------------------------------------------------------
-- 1. People: departments, profile fields, permissions
-- ---------------------------------------------------------------------
create table public.departments (
  id uuid primary key default gen_random_uuid(),
  name text not null unique check (length(btrim(name)) > 0),
  description text,
  color text not null default '#4388d6',
  sort_order int not null default 0,
  is_active boolean not null default true
);
alter table public.team_members
  add column department_id uuid references public.departments(id) on delete set null,
  add column phone text,
  add column leadership_role text,
  add column staff_role text,
  add column skills text,
  add column seniority int not null default 0,
  add column weekly_capacity numeric(5,1) not null default 40 check (weekly_capacity between 0 and 168),
  add column attendance_enabled boolean not null default true,
  add column evaluator_id uuid references public.team_members(id) on delete set null check (evaluator_id is null or evaluator_id <> id);

-- Per person: modules hidden from them, and extra delete rights. Written by the Super User only.
create table public.member_permissions (
  member_id uuid primary key references public.team_members(id) on delete cascade,
  hidden_modules text[] not null default '{}'
    check (hidden_modules <@ array['time','attendance','evaluations','reviews','reports','events','checklists','voice']),
  can_delete text[] not null default '{}'
    check (can_delete <@ array['evaluations','reports'])
);
create or replace function public.module_ok(m text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_member_id() is not null and (public.is_admin() or not exists (
    select 1 from public.member_permissions p where p.member_id = public.my_member_id() and m = any(p.hidden_modules)))
$$;
create or replace function public.may_delete(area text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.is_super_user() or (public.my_tier() <> 'guest' and exists (
    select 1 from public.member_permissions p where p.member_id = public.my_member_id() and area = any(p.can_delete)))
$$;
create or replace function public.not_guest() returns boolean
language sql stable as $$ select coalesce(public.my_tier() <> 'guest', false) $$;

-- ---------------------------------------------------------------------
-- 2. Companies and projects
-- ---------------------------------------------------------------------
alter table public.companies
  add column description text,
  add column logo_url text,
  add column color text not null default '#344b68',
  add column head_id uuid references public.team_members(id) on delete set null,
  add column head_role text not null default 'Managing Director' check (head_role in ('Managing Director','Chief Executive Officer'));

alter table public.projects
  add column code text,
  add column description text,
  add column status text not null default 'active' check (status in ('planning','active','on_hold','completed','cancelled')),
  add column priority text not null default 'medium' check (priority in ('low','medium','high','critical')),
  add column start_date date,
  add column end_date date,
  add column budget numeric(14,2) check (budget is null or budget >= 0),
  add column spent numeric(14,2) not null default 0 check (spent >= 0),
  add column progress int not null default 0 check (progress between 0 and 100),
  add column auto_progress boolean not null default true,
  add column director_id uuid references public.team_members(id) on delete set null,
  add column client text,
  add column color text not null default '#4388d6',
  add constraint projects_dates check (end_date is null or start_date is null or end_date >= start_date);
create unique index projects_code_uq on public.projects (lower(code)) where code is not null;

create table public.project_members (
  project_id uuid not null references public.projects(id) on delete cascade,
  member_id uuid not null references public.team_members(id) on delete cascade,
  primary key (project_id, member_id)
);

-- ---------------------------------------------------------------------
-- 3. Tasks: planning fields, quarantine, subtask time and marks
-- ---------------------------------------------------------------------
create table public.task_extras (
  task_id uuid primary key references public.tasks(id) on delete cascade,
  start_date date,
  tags text[] not null default '{}',
  progress int not null default 0 check (progress between 0 and 100),
  evaluation_mark int check (evaluation_mark between 0 and 100)
);
alter table public.subtasks
  add column hours numeric(6,2) not null default 0 check (hours >= 0),
  add column mark int check (mark between 0 and 100);

-- A quarantined task is frozen until an admin restores it.
create table public.task_quarantine (
  task_id uuid primary key references public.tasks(id) on delete cascade,
  reason text not null check (length(btrim(reason)) > 0),
  quarantined_by uuid references public.team_members(id) on delete set null,
  quarantined_at timestamptz not null default now()
);
create or replace function public.is_quarantined(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.task_quarantine q where q.task_id = tid)
$$;
create or replace function public.guard_quarantine() returns trigger
language plpgsql set search_path = public as $$
declare tid uuid;
begin
  if current_user in ('authenticated','anon') then
    if tg_table_name = 'tasks' then tid := new.id;
    elsif tg_op = 'DELETE' then tid := old.task_id;
    else tid := new.task_id; end if;
    if public.is_quarantined(tid) then raise exception 'This task is in quarantine. An admin has to restore it first.'; end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
create trigger tasks_quarantine before update on public.tasks for each row execute function public.guard_quarantine();
create trigger subtasks_quarantine before insert or update or delete on public.subtasks for each row execute function public.guard_quarantine();
create trigger task_updates_quarantine before insert on public.task_updates for each row execute function public.guard_quarantine();
create trigger task_extras_quarantine before insert or update on public.task_extras for each row execute function public.guard_quarantine();

create or replace function public.quarantine_task(p_task uuid, p_reason text) returns void
language plpgsql security definer set search_path = public as $$
declare t public.tasks;
begin
  if not public.is_admin() then raise exception 'Only an admin can quarantine a task'; end if;
  if coalesce(btrim(p_reason), '') = '' then raise exception 'A reason is required'; end if;
  select * into t from public.tasks where id = p_task and not is_deleted;
  if t.id is null then raise exception 'Task not found'; end if;
  insert into public.task_quarantine (task_id, reason, quarantined_by) values (p_task, btrim(p_reason), public.my_member_id());
  perform public.log_event(t, 'field_changed', 'Quarantined: ' || btrim(p_reason), 'Quarantine', null, 'Quarantined');
end $$;
create or replace function public.restore_task(p_task uuid) returns void
language plpgsql security definer set search_path = public as $$
declare t public.tasks;
begin
  if not public.is_admin() then raise exception 'Only an admin can restore a task'; end if;
  delete from public.task_quarantine where task_id = p_task;
  if not found then raise exception 'This task is not in quarantine'; end if;
  select * into t from public.tasks where id = p_task;
  perform public.log_event(t, 'field_changed', 'Restored from quarantine', 'Quarantine', 'Quarantined', null);
end $$;

-- Only managers and above give marks.
create or replace function public.guard_marks() returns trigger
language plpgsql set search_path = public as $$
declare changed boolean;
begin
  if tg_table_name = 'subtasks' then
    changed := new.mark is distinct from (case when tg_op = 'UPDATE' then old.mark end);
  else
    changed := new.evaluation_mark is distinct from (case when tg_op = 'UPDATE' then old.evaluation_mark end);
  end if;
  if changed and current_user in ('authenticated','anon') and not public.is_manager_or_admin() then
    raise exception 'Only a manager or an admin can give a mark';
  end if;
  return new;
end $$;
-- one function, two tables: the branch not taken is never evaluated
create trigger subtasks_marks before insert or update on public.subtasks for each row execute function public.guard_marks();
create trigger task_extras_marks before insert or update on public.task_extras for each row execute function public.guard_marks();

-- Hours and mark of a subtask, and nothing else. Managers may not edit subtasks directly, but they do give marks.
create or replace function public.set_subtask_work(p_id uuid, p_hours numeric, p_mark integer default null, p_set_mark boolean default false) returns void
language plpgsql security definer set search_path = public as $$
declare s public.subtasks; me uuid := public.my_member_id();
begin
  select * into s from public.subtasks where id = p_id;
  if s.id is null or me is null or public.my_tier() = 'guest'
     or not (public.is_manager_or_admin() or me in (s.assigned_to_id, s.created_by) or public.task_assignee(s.task_id) = me)
     or not (public.can_see_task(s.task_id) or s.assigned_to_id = me) then
    raise exception 'You cannot change this subtask';
  end if;
  -- the triggers trust privileged functions, so these two rules are checked here
  if p_set_mark and not public.is_manager_or_admin() then raise exception 'Only a manager or an admin can give a mark'; end if;
  if exists (select 1 from public.task_quarantine where task_id = s.task_id) then raise exception 'This task is in quarantine'; end if;
  update public.subtasks set hours = p_hours, mark = case when p_set_mark then p_mark else mark end where id = p_id;
end $$;
revoke execute on function public.set_subtask_work(uuid, numeric, integer, boolean) from public, anon;
grant execute on function public.set_subtask_work(uuid, numeric, integer, boolean) to authenticated;

-- ---------------------------------------------------------------------
-- 4. Time tracking and attendance
-- ---------------------------------------------------------------------
create table public.time_entries (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.team_members(id),
  task_id uuid references public.tasks(id) on delete set null,
  project_id uuid references public.projects(id) on delete set null,
  work_date date not null default public.today_pk(),
  hours numeric(5,2) not null check (hours > 0 and hours <= 24),
  notes text,
  created_at timestamptz not null default now()
);
create index time_entries_member_idx on public.time_entries (member_id, work_date desc);
create index time_entries_task_idx on public.time_entries (task_id);
create index time_entries_project_idx on public.time_entries (project_id);
create or replace function public.time_entries_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare total numeric;
begin
  if new.work_date > public.today_pk() then raise exception 'Time cannot be logged for a future date'; end if;
  if new.task_id is not null then select project_id into new.project_id from public.tasks where id = new.task_id; end if;
  select coalesce(sum(hours), 0) into total from public.time_entries
   where member_id = new.member_id and work_date = new.work_date and id <> new.id;
  if total + new.hours > 24 then raise exception 'That would be more than 24 hours on one day'; end if;
  return new;
end $$;
create trigger time_entries_bi before insert or update on public.time_entries for each row execute function public.time_entries_check();

create table public.attendance (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.team_members(id) on delete cascade,
  day date not null,
  status text not null default 'present' check (status in ('present','off','sick','half_day','wfh','leave','annual_leave')),
  notes text,
  marked_by uuid references public.team_members(id) on delete set null default public.my_member_id(),
  unique (member_id, day)
);
create index attendance_day_idx on public.attendance (day);

-- ---------------------------------------------------------------------
-- 5. Evaluations: weighted templates, 1-5 ratings, score calculated by the database
-- ---------------------------------------------------------------------
create table public.evaluation_templates (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  company_type text not null default 'Common' check (company_type in ('E-Commerce','Corporate','Common')),
  description text,
  version int not null default 1,
  is_active boolean not null default true,
  sort_order int not null default 0
);
create table public.template_criteria (
  id uuid primary key default gen_random_uuid(),
  template_id uuid not null references public.evaluation_templates(id) on delete cascade,
  name text not null check (length(btrim(name)) > 0),
  weight numeric(5,2) not null check (weight > 0 and weight <= 100),
  how_measured text,
  sort_order int not null default 0,
  is_active boolean not null default true
);
create table public.evaluations (
  id uuid primary key default gen_random_uuid(),
  employee_id uuid not null references public.team_members(id),
  evaluator_id uuid not null references public.team_members(id),
  template_id uuid references public.evaluation_templates(id) on delete set null,
  template_name text not null,
  template_version int not null default 1,
  cycle text not null default 'Monthly' check (cycle in ('Weekly','Fortnightly','Monthly','Quarterly','Half-Yearly','Yearly','Custom')),
  period_start date not null,
  period_end date not null,
  manual_score numeric(5,2) not null default 0,
  auto_score numeric(5,2),
  auto_weight int not null default 40 check (auto_weight between 0 and 100),
  final_score numeric(5,2) not null default 0,
  grade text,
  strengths text,
  improvement_areas text,
  action_plan text,
  status text not null default 'draft' check (status in ('draft','submitted','acknowledged')),
  employee_comment text,
  submitted_at timestamptz,
  acknowledged_at timestamptz,
  created_at timestamptz not null default now(),
  check (period_end >= period_start),
  check (employee_id <> evaluator_id)
);
create index evaluations_employee_idx on public.evaluations (employee_id, period_end desc);
create table public.evaluation_ratings (
  id uuid primary key default gen_random_uuid(),
  evaluation_id uuid not null references public.evaluations(id) on delete cascade,
  criterion text not null,
  weight numeric(5,2) not null,
  how_measured text,
  rating int check (rating between 1 and 5),
  comment text,
  sort_order int not null default 0
);
create index evaluation_ratings_ev_idx on public.evaluation_ratings (evaluation_id);

-- Task score for a period: due tasks closed on time = 100, closed late = 50, still open past the due date = 0.
create or replace function public.task_score(p_member uuid, p_from date, p_to date) returns numeric
language sql stable security definer set search_path = public as $$
  select round(avg(case when s.is_closed and t.closed_on <= t.due_date then 100 when s.is_closed then 50 else 0 end), 2)
    from public.tasks t join public.statuses s on s.id = t.status_id
   where t.assigned_to_id = p_member and not t.is_deleted and t.due_date between p_from and p_to
     and s.system_key is distinct from 'cancelled' and (s.is_closed or t.due_date < public.today_pk())
     and not public.is_quarantined(t.id)
$$;
create or replace function public.recalc_evaluation(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare e public.evaluations; m numeric; a numeric; f numeric;
begin
  select * into e from public.evaluations where id = p_id;
  if e.id is null then return; end if;
  select round(coalesce(sum(coalesce(rating, 0) / 5.0 * weight) / nullif(sum(weight), 0) * 100, 0), 2) into m
    from public.evaluation_ratings where evaluation_id = p_id;
  a := public.task_score(e.employee_id, e.period_start, e.period_end);
  f := case when a is null then m else round(m * (100 - e.auto_weight) / 100 + a * e.auto_weight / 100, 2) end;
  update public.evaluations set manual_score = m, auto_score = a, final_score = f,
         grade = case when f >= 90 then 'A+' when f >= 80 then 'A' when f >= 70 then 'B' when f >= 60 then 'C' when f >= 50 then 'D' else 'E' end
   where id = p_id;
end $$;
create or replace function public.ratings_after() returns trigger
language plpgsql security definer set search_path = public as $$
begin perform public.recalc_evaluation(new.evaluation_id); return null; end $$;
create trigger evaluation_ratings_au after update on public.evaluation_ratings for each row execute function public.ratings_after();

create or replace function public.can_evaluate(p_employee uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.module_ok('evaluations') and p_employee <> public.my_member_id() and (public.is_admin()
    or (public.is_manager_or_admin() and exists (select 1 from public.team_members m where m.id = p_employee
        and public.my_member_id() in (m.evaluator_id, m.responsible_to_id))))
$$;
create or replace function public.start_evaluation(p_employee uuid, p_template uuid, p_cycle text, p_from date, p_to date, p_auto_weight int default 40)
returns uuid language plpgsql security definer set search_path = public as $$
declare v uuid; t public.evaluation_templates;
begin
  if not coalesce(public.can_evaluate(p_employee), false) then raise exception 'You can only evaluate people you are the evaluator of'; end if;
  select * into t from public.evaluation_templates where id = p_template and is_active;
  if t.id is null then raise exception 'Choose an active template'; end if;
  if not exists (select 1 from public.template_criteria where template_id = p_template and is_active) then raise exception 'This template has no criteria yet'; end if;
  insert into public.evaluations (employee_id, evaluator_id, template_id, template_name, template_version, cycle, period_start, period_end, auto_weight)
  values (p_employee, public.my_member_id(), t.id, t.name, t.version, p_cycle, p_from, p_to, p_auto_weight) returning id into v;
  insert into public.evaluation_ratings (evaluation_id, criterion, weight, how_measured, sort_order)
  select v, name, weight, how_measured, sort_order from public.template_criteria where template_id = p_template and is_active;
  perform public.recalc_evaluation(v);
  return v;
end $$;
-- Only the free-text parts of a draft can be written directly (see the column grants below).
create or replace function public.submit_evaluation(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare e public.evaluations;
begin
  select * into e from public.evaluations where id = p_id;
  if e.id is null or not (e.evaluator_id = public.my_member_id() or public.is_admin()) then raise exception 'Only the evaluator can submit this'; end if;
  if e.employee_id = public.my_member_id() then raise exception 'You cannot submit your own evaluation'; end if;
  if e.status <> 'draft' then raise exception 'This evaluation was already submitted'; end if;
  if exists (select 1 from public.evaluation_ratings where evaluation_id = p_id and rating is null) then raise exception 'Rate every criterion before submitting'; end if;
  perform public.recalc_evaluation(p_id);
  update public.evaluations set status = 'submitted', submitted_at = now() where id = p_id;
  perform public.notify(e.employee_id, 'evaluation', 'Your evaluation is ready', e.template_name, '/evaluations');
end $$;
create or replace function public.acknowledge_evaluation(p_id uuid, p_comment text default null) returns void
language plpgsql security definer set search_path = public as $$
declare e public.evaluations;
begin
  select * into e from public.evaluations where id = p_id;
  if e.id is null or e.employee_id is distinct from public.my_member_id() then raise exception 'Only the employee can acknowledge this'; end if;
  if e.status <> 'submitted' then raise exception 'There is nothing to acknowledge'; end if;
  update public.evaluations set status = 'acknowledged', acknowledged_at = now(), employee_comment = nullif(btrim(p_comment), '') where id = p_id;
  perform public.notify(e.evaluator_id, 'evaluation', 'Evaluation acknowledged', e.template_name, '/evaluations');
end $$;

-- ---------------------------------------------------------------------
-- 6. Management reviews
-- ---------------------------------------------------------------------
create table public.management_reviews (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) > 0),
  review_date date not null default public.today_pk(),
  project_id uuid references public.projects(id) on delete set null,
  reviewer_id uuid references public.team_members(id) on delete set null,
  status text not null default 'scheduled' check (status in ('scheduled','in_progress','completed','action_required')),
  objectives text, findings text, action_items text,
  score int check (score between 0 and 100),
  next_review_date date,
  created_by uuid references public.team_members(id) on delete set null default public.my_member_id(),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- 7. Written reports with an approval route
-- ---------------------------------------------------------------------
create table public.work_reports (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) > 0),
  report_type text not null default 'weekly' check (report_type in ('weekly','monthly','quarterly','project','financial','risk')),
  period text,
  project_id uuid references public.projects(id) on delete set null,
  summary text, key_findings text, recommendations text,
  report_date date not null default public.today_pk(),
  author_id uuid not null references public.team_members(id) default public.my_member_id(),
  reviewer_id uuid references public.team_members(id) on delete set null,
  status text not null default 'draft' check (status in ('draft','submitted','forwarded','rerouted','reverted','approved')),
  created_at timestamptz not null default now()
);
create table public.work_report_history (
  id uuid primary key default gen_random_uuid(),
  report_id uuid not null references public.work_reports(id) on delete cascade,
  action text not null,
  actor_id uuid references public.team_members(id) on delete set null,
  to_id uuid references public.team_members(id) on delete set null,
  note text,
  at timestamptz not null default now()
);
create index work_report_history_idx on public.work_report_history (report_id, at);
create or replace function public.can_see_report(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.module_ok('reports') and exists (select 1 from public.work_reports r where r.id = rid and (
    public.my_member_id() in (r.author_id, r.reviewer_id)
    or (r.status <> 'draft' and public.is_manager_or_admin())))
$$;
create or replace function public.report_action(p_id uuid, p_action text, p_to uuid default null, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r public.work_reports; me uuid := public.my_member_id(); st text; rev uuid; tell uuid;
begin
  if not (public.module_ok('reports') and public.not_guest()) then raise exception 'You don''t have permission to do that.'; end if;
  select * into r from public.work_reports where id = p_id for update;
  if r.id is null then raise exception 'Report not found'; end if;
  if p_to is not null and not exists (select 1 from public.team_members where id = p_to and is_active) then raise exception 'Choose an active person'; end if;
  if p_action = 'submit' then
    if me is distinct from r.author_id or r.status not in ('draft','reverted') then raise exception 'Only the author can submit a draft'; end if;
    rev := coalesce(p_to, r.reviewer_id);
    if rev is null then raise exception 'Choose who should review it'; end if;
    if rev = me then raise exception 'Someone else has to review your report'; end if;
    st := 'submitted'; tell := rev;
  else
    if r.status not in ('submitted','forwarded','rerouted') then raise exception 'This report is not waiting for a review'; end if;
    if me = r.author_id or not (me = r.reviewer_id or public.is_admin()) then raise exception 'Only the current reviewer can do that'; end if;
    if p_action in ('forward','reroute') then
      if p_to is null or p_to in (r.author_id, r.reviewer_id) then raise exception 'Choose another person to send it to'; end if;
      st := case p_action when 'forward' then 'forwarded' else 'rerouted' end; rev := p_to; tell := p_to;
    elsif p_action = 'revert' then
      if coalesce(btrim(p_note), '') = '' then raise exception 'Say what needs to change'; end if;
      st := 'reverted'; rev := r.reviewer_id; tell := r.author_id;
    elsif p_action = 'approve' then st := 'approved'; rev := r.reviewer_id; tell := r.author_id;
    else raise exception 'Unknown action'; end if;
  end if;
  update public.work_reports set status = st, reviewer_id = rev where id = p_id;
  insert into public.work_report_history (report_id, action, actor_id, to_id, note) values (p_id, st, me, tell, nullif(btrim(p_note), ''));
  perform public.notify(tell, 'report', 'Report ' || st, r.title, '/report-desk');
end $$;

-- ---------------------------------------------------------------------
-- 8. Calendar events, private checklists, personal groups
-- ---------------------------------------------------------------------
create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) > 0),
  description text,
  event_date date not null,
  end_date date,
  event_type text not null default 'meeting' check (event_type in ('meeting','deadline','milestone','review','training','other')),
  project_id uuid references public.projects(id) on delete set null,
  location text,
  attendee_ids uuid[] not null default '{}',
  reminder_days int not null default 1 check (reminder_days between 0 and 60),
  visibility text not null default 'team' check (visibility in ('global','team','selected')),
  created_by uuid not null references public.team_members(id) default public.my_member_id(),
  check (end_date is null or end_date >= event_date)
);
create index calendar_events_date_idx on public.calendar_events (event_date);

create table public.checklists (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.team_members(id) on delete cascade default public.my_member_id(),
  title text not null check (length(btrim(title)) > 0),
  description text,
  kind text not null default 'personal' check (kind in ('daily','weekly','monthly','routine','personal')),
  items jsonb not null default '[]' check (jsonb_typeof(items) = 'array'),
  last_reset date not null default public.today_pk(),
  created_at timestamptz not null default now()
);
create table public.member_groups (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.team_members(id) on delete cascade default public.my_member_id(),
  name text not null check (length(btrim(name)) > 0),
  member_ids uuid[] not null default '{}'
);

-- ---------------------------------------------------------------------
-- 9. Voice notes and messages (audio is in the private 'voice' bucket, under the sender's own folder)
-- ---------------------------------------------------------------------
create table public.voice_messages (
  id uuid primary key default gen_random_uuid(),
  sender_id uuid not null references public.team_members(id) on delete cascade default public.my_member_id(),
  recipient_id uuid references public.team_members(id) on delete cascade,   -- null = a note to self
  audio_path text not null unique,
  seconds int not null default 0 check (seconds between 0 and 600),
  note text,
  heard_at timestamptz,
  sender_removed boolean not null default false,
  recipient_removed boolean not null default false,
  created_at timestamptz not null default now()
);
create or replace function public.voice_action(p_id uuid, p_action text) returns void
language plpgsql security definer set search_path = public as $$
declare v public.voice_messages; me uuid := public.my_member_id();
begin
  select * into v from public.voice_messages where id = p_id;
  if v.id is null or me is null or not (me = v.sender_id or me is not distinct from v.recipient_id) then raise exception 'Message not found'; end if;
  if p_action = 'heard' then
    update public.voice_messages set heard_at = coalesce(heard_at, now()) where id = p_id and recipient_id = me;
  elsif p_action = 'remove' then
    update public.voice_messages set sender_removed = sender_removed or sender_id = me,
           recipient_removed = recipient_removed or recipient_id is not distinct from me where id = p_id;
  else raise exception 'Unknown action'; end if;
end $$;
create or replace function public.can_hear(p_path text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.voice_messages v where v.audio_path = p_path and (
    (v.sender_id = public.my_member_id() and not v.sender_removed) or (v.recipient_id = public.my_member_id() and not v.recipient_removed)))
$$;

-- ---------------------------------------------------------------------
-- 10. Notifications (written by the database only)
-- ---------------------------------------------------------------------
create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.team_members(id) on delete cascade,
  kind text not null,
  title text not null,
  body text,
  link text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_member_idx on public.notifications (member_id, created_at desc);
create or replace function public.notify(p_member uuid, p_kind text, p_title text, p_body text, p_link text) returns void
language sql security definer set search_path = public as $$
  insert into public.notifications (member_id, kind, title, body, link)
  select p_member, p_kind, p_title, p_body, p_link
   where p_member is not null and p_member is distinct from public.my_member_id()
$$;
create or replace function public.pms_notify() returns trigger
language plpgsql security definer set search_path = public as $$
declare code text; m uuid;
begin
  if tg_table_name = 'tasks' then
    if new.source = 'imported' then return null; end if;
    if tg_op = 'UPDATE' then
      if new.assigned_to_id is not distinct from old.assigned_to_id then return null; end if;
    end if;
    perform public.notify(new.assigned_to_id, 'task', 'Task assigned to you', new.task_code || ' · ' || new.title, '/tasks/' || new.task_code);
  elsif tg_table_name = 'subtasks' then
    if tg_op = 'UPDATE' then
      if new.assigned_to_id is not distinct from old.assigned_to_id then return null; end if;
    end if;
    select task_code into code from public.tasks where id = new.task_id;
    perform public.notify(new.assigned_to_id, 'subtask', 'Subtask assigned to you', code || ' · ' || new.title, '/tasks/' || code);
  elsif tg_table_name = 'voice_messages' then
    perform public.notify(new.recipient_id, 'voice', 'New voice message', new.note, '/voice');
  elsif tg_table_name = 'calendar_events' then
    foreach m in array new.attendee_ids loop
      if tg_op = 'UPDATE' then
        if m = any(old.attendee_ids) then continue; end if;
      end if;
      perform public.notify(m, 'event', 'You are invited: ' || new.title, to_char(new.event_date, 'DD-Mon-YYYY'), '/calendar');
    end loop;
  end if;
  return null;
end $$;
create trigger tasks_notify after insert or update on public.tasks for each row execute function public.pms_notify();
create trigger subtasks_notify after insert or update on public.subtasks for each row execute function public.pms_notify();
create trigger voice_notify after insert on public.voice_messages for each row execute function public.pms_notify();
create trigger events_notify after insert or update on public.calendar_events for each row execute function public.pms_notify();

-- ---------------------------------------------------------------------
-- 11. Aggregates and audit
-- ---------------------------------------------------------------------
-- Counts only, so everyone sees the same project progress even when they can't open every task.
create or replace function public.project_stats()
returns table (project_id uuid, total int, closed int, overdue int, hours numeric)
language sql stable security definer set search_path = public as $$
  select p.id,
         count(t.id)::int,
         (count(t.id) filter (where s.is_closed))::int,
         (count(t.id) filter (where not s.is_closed and t.due_date < public.today_pk()))::int,
         coalesce((select sum(e.hours) from public.time_entries e where e.project_id = p.id), 0)
    from public.projects p
    left join public.tasks t on t.project_id = p.id and not t.is_deleted
    left join public.statuses s on s.id = t.status_id
   where public.not_guest()
   group by p.id
$$;
create or replace function public.pms_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare o jsonb := case when tg_op <> 'INSERT' then to_jsonb(old) end; n jsonb := case when tg_op <> 'DELETE' then to_jsonb(new) end;
begin
  insert into public.audit_log (entity, entity_id, action, old_value, new_value, actor_id)
  values (tg_table_name, coalesce(n->>'id', o->>'id', n->>'member_id', o->>'member_id')::uuid, lower(tg_op), o, n, public.my_member_id());
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['departments','member_permissions','attendance','evaluation_templates','template_criteria','management_reviews'] loop
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.pms_audit()', t || '_audit', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 12. Row level security
-- ---------------------------------------------------------------------
do $$ declare t text; begin
  foreach t in array array['departments','member_permissions','project_members','task_extras','task_quarantine','time_entries','attendance',
    'evaluation_templates','template_criteria','evaluations','evaluation_ratings','management_reviews','work_reports','work_report_history',
    'calendar_events','checklists','member_groups','voice_messages','notifications'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
  -- reference data: every team member reads, admins write
  foreach t in array array['departments','project_members','evaluation_templates','template_criteria'] loop
    execute format('create policy %I on public.%I for select to authenticated using (public.my_member_id() is not null)', t || '_read', t);
    execute format('create policy %I on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t || '_admin', t);
  end loop;
end $$;

create policy member_permissions_read on public.member_permissions for select to authenticated using (member_id = public.my_member_id() or public.is_admin());
create policy member_permissions_write on public.member_permissions for all to authenticated using (public.is_super_user()) with check (public.is_super_user());

create policy task_extras_read on public.task_extras for select to authenticated using (public.can_see_task(task_id));
create policy task_extras_insert on public.task_extras for insert to authenticated
  with check (public.not_guest() and (public.is_manager_or_admin() or public.task_assignee(task_id) = public.my_member_id()));
create policy task_extras_update on public.task_extras for update to authenticated
  using (public.not_guest() and (public.is_manager_or_admin() or public.task_assignee(task_id) = public.my_member_id()))
  with check (public.not_guest() and (public.is_manager_or_admin() or public.task_assignee(task_id) = public.my_member_id()));
create policy task_quarantine_read on public.task_quarantine for select to authenticated using (public.can_see_task(task_id));

create policy time_read on public.time_entries for select to authenticated
  using (public.module_ok('time') and (member_id = public.my_member_id() or public.is_manager_or_admin()));
create policy time_insert on public.time_entries for insert to authenticated
  with check (public.module_ok('time') and public.not_guest() and (member_id = public.my_member_id() or public.is_admin())
              and (task_id is null or public.can_see_task(task_id)));
create policy time_update on public.time_entries for update to authenticated
  using (public.module_ok('time') and public.not_guest() and (member_id = public.my_member_id() or public.is_admin()))
  with check (public.not_guest() and (member_id = public.my_member_id() or public.is_admin()) and (task_id is null or public.can_see_task(task_id)));
create policy time_delete on public.time_entries for delete to authenticated
  using (public.module_ok('time') and public.not_guest() and (member_id = public.my_member_id() or public.is_admin()));

create policy attendance_read on public.attendance for select to authenticated
  using (public.module_ok('attendance') and (member_id = public.my_member_id() or public.is_manager_or_admin()));
create policy attendance_admin on public.attendance for all to authenticated using (public.is_admin()) with check (public.is_admin());

create policy evaluations_read on public.evaluations for select to authenticated
  using (public.module_ok('evaluations') and (evaluator_id = public.my_member_id()
         or (public.is_admin() and employee_id <> public.my_member_id())
         or (employee_id = public.my_member_id() and status <> 'draft')));
create policy evaluations_update on public.evaluations for update to authenticated
  using (status = 'draft' and evaluator_id = public.my_member_id() and public.module_ok('evaluations')) with check (status = 'draft');
create policy evaluations_delete on public.evaluations for delete to authenticated
  using (employee_id <> public.my_member_id() and ((status = 'draft' and evaluator_id = public.my_member_id()) or public.may_delete('evaluations')));
revoke insert, update on public.evaluations from authenticated;
grant update (strengths, improvement_areas, action_plan) on public.evaluations to authenticated;
create policy ratings_read on public.evaluation_ratings for select to authenticated
  using (exists (select 1 from public.evaluations e where e.id = evaluation_id));      -- follows evaluations_read
create policy ratings_update on public.evaluation_ratings for update to authenticated
  using (exists (select 1 from public.evaluations e where e.id = evaluation_id and e.status = 'draft' and e.evaluator_id = public.my_member_id()));
revoke insert, update, delete on public.evaluation_ratings from authenticated;
grant update (rating, comment) on public.evaluation_ratings to authenticated;

create policy reviews_read on public.management_reviews for select to authenticated using (public.module_ok('reviews') and public.is_manager_or_admin());
create policy reviews_insert on public.management_reviews for insert to authenticated with check (public.module_ok('reviews') and public.is_manager_or_admin());
create policy reviews_update on public.management_reviews for update to authenticated
  using (public.module_ok('reviews') and public.is_manager_or_admin()) with check (public.is_manager_or_admin());
create policy reviews_delete on public.management_reviews for delete to authenticated using (public.is_admin());

create policy reports_read on public.work_reports for select to authenticated
  using (public.module_ok('reports') and (public.my_member_id() in (author_id, reviewer_id) or (status <> 'draft' and public.is_manager_or_admin())));
create policy reports_insert on public.work_reports for insert to authenticated
  with check (public.module_ok('reports') and public.not_guest() and author_id = public.my_member_id() and status = 'draft');
create policy reports_update on public.work_reports for update to authenticated
  using (public.module_ok('reports') and public.not_guest() and author_id = public.my_member_id() and status in ('draft','reverted'))
  with check (author_id = public.my_member_id());
create policy reports_delete on public.work_reports for delete to authenticated
  using ((author_id = public.my_member_id() and status = 'draft') or public.may_delete('reports'));
revoke update on public.work_reports from authenticated;
grant update (title, report_type, period, project_id, summary, key_findings, recommendations, report_date, reviewer_id) on public.work_reports to authenticated;
create policy report_history_read on public.work_report_history for select to authenticated using (public.can_see_report(report_id));

create policy events_read on public.calendar_events for select to authenticated
  using (public.module_ok('events') and (created_by = public.my_member_id() or public.is_admin() or visibility = 'global'
         or (visibility = 'team' and public.not_guest()) or public.my_member_id() = any(attendee_ids)));
create policy events_insert on public.calendar_events for insert to authenticated
  with check (public.module_ok('events') and public.not_guest() and created_by = public.my_member_id());
create policy events_update on public.calendar_events for update to authenticated
  using (public.not_guest() and (created_by = public.my_member_id() or public.is_admin())) with check (public.not_guest());
create policy events_delete on public.calendar_events for delete to authenticated
  using (public.not_guest() and (created_by = public.my_member_id() or public.is_admin()));

create policy checklists_own on public.checklists for all to authenticated
  using (owner_id = public.my_member_id() and public.module_ok('checklists')) with check (owner_id = public.my_member_id());
create policy groups_own on public.member_groups for all to authenticated
  using (owner_id = public.my_member_id()) with check (owner_id = public.my_member_id());

create policy voice_read on public.voice_messages for select to authenticated
  using (public.module_ok('voice') and ((sender_id = public.my_member_id() and not sender_removed)
         or (recipient_id = public.my_member_id() and not recipient_removed)));
create policy voice_insert on public.voice_messages for insert to authenticated
  with check (public.module_ok('voice') and public.not_guest() and sender_id = public.my_member_id()
              and split_part(audio_path, '/', 1) = auth.uid()::text and heard_at is null and not sender_removed and not recipient_removed);
revoke update, delete on public.voice_messages from authenticated;

create policy notifications_own on public.notifications for select to authenticated using (member_id = public.my_member_id());
create policy notifications_read_mark on public.notifications for update to authenticated
  using (member_id = public.my_member_id()) with check (member_id = public.my_member_id());
revoke insert, update, delete on public.notifications from authenticated;
grant update (read_at) on public.notifications to authenticated;

-- Private bucket for the audio
insert into storage.buckets (id, name, public) values ('voice', 'voice', false) on conflict (id) do nothing;
create policy voice_upload on storage.objects for insert to authenticated
  with check (bucket_id = 'voice' and split_part(name, '/', 1) = auth.uid()::text and public.module_ok('voice') and public.not_guest());
create policy voice_listen on storage.objects for select to authenticated
  using (bucket_id = 'voice' and public.can_hear(name));

-- ---------------------------------------------------------------------
-- 13. Function privileges: nothing for signed-out callers; internals are database-only
-- ---------------------------------------------------------------------
do $$ declare r record; begin
  for r in select p.oid::regprocedure as sig, p.proname from pg_proc p join pg_namespace n on n.oid = p.pronamespace
            where n.nspname = 'public' and p.proname in ('module_ok','may_delete','not_guest','is_quarantined','guard_quarantine','quarantine_task',
              'restore_task','guard_marks','time_entries_check','task_score','recalc_evaluation','ratings_after','can_evaluate','start_evaluation',
              'submit_evaluation','acknowledge_evaluation','can_see_report','report_action','voice_action','can_hear','notify','pms_notify','project_stats','pms_audit') loop
    execute format('revoke execute on function %s from public, anon', r.sig);
    if r.proname in ('guard_quarantine','guard_marks','time_entries_check','task_score','recalc_evaluation','ratings_after','notify','pms_notify','pms_audit') then
      execute format('revoke execute on function %s from authenticated', r.sig);
    else
      execute format('grant execute on function %s to authenticated', r.sig);
    end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 14. A starter evaluation template (edit or replace it in Evaluations > Templates)
-- ---------------------------------------------------------------------
with t as (insert into public.evaluation_templates (name, description) values ('General Performance', 'Starter template') returning id)
insert into public.template_criteria (template_id, name, weight, how_measured, sort_order)
select t.id, c.name, c.weight, c.how, c.o from t, (values
  ('Quality of work', 30, 'Accuracy and completeness of finished tasks', 1),
  ('Timeliness', 25, 'Work finished by the due date', 2),
  ('Communication', 20, 'Clear and regular updates', 3),
  ('Teamwork', 15, 'Helps others and shares information', 4),
  ('Initiative', 10, 'Finds and solves problems without being asked', 5)) as c(name, weight, how, o);
