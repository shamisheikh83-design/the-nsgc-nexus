-- The NSGC Nexus: second part of the PMS features. Apply once, after 2026-12-24-pms-modules.sql.

-- ---------------------------------------------------------------------
-- 1. Only linked team members read names, companies and projects (a signed-up stranger reads nothing)
-- ---------------------------------------------------------------------
create policy team_members_linked on public.team_members as restrictive for select to authenticated using ((select public.my_member_id()) is not null);
create policy companies_linked on public.companies as restrictive for select to authenticated using ((select public.my_member_id()) is not null);
create or replace function public.admin_unclaimed() returns boolean
language sql stable security definer set search_path = public as $$
  select not exists (select 1 from public.team_members where access = 'super_user' and is_active and user_id is not null)
$$;

-- ---------------------------------------------------------------------
-- 2. People limited to certain projects (empty = all projects), and delete rights for projects and companies
-- ---------------------------------------------------------------------
alter table public.member_permissions add column allowed_project_ids uuid[] not null default '{}';
alter table public.member_permissions drop constraint member_permissions_can_delete_check;
alter table public.member_permissions add constraint member_permissions_can_delete_check
  check (can_delete <@ array['evaluations','reports','projects','companies']);

create or replace function public.project_ok(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p is null or public.is_admin() or not exists (
    select 1 from public.member_permissions x where x.member_id = public.my_member_id()
       and cardinality(x.allowed_project_ids) > 0 and not (p = any(x.allowed_project_ids)))
$$;
create or replace function public.can_see_task(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tasks t where t.id = tid and (
    (public.is_manager_or_admin() and public.project_ok(t.project_id)) or t.assigned_to_id = public.my_member_id()))
  or public.has_subtask_on(tid)
$$;
create or replace function public.can_add_subtask(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_tier() <> 'guest' and exists (select 1 from public.tasks t where t.id = tid and not t.is_deleted and (
    (public.is_manager_or_admin() and public.project_ok(t.project_id)) or t.assigned_to_id = public.my_member_id() or public.has_subtask_on(tid)))
$$;
create policy projects_allowed on public.projects as restrictive for select to authenticated
  using ((select public.my_member_id()) is not null and public.project_ok(id));
create policy tasks_allowed on public.tasks as restrictive for select to authenticated
  using (public.project_ok(project_id) or assigned_to_id = public.my_member_id() or public.has_subtask_on(id));
create policy tasks_allowed_write on public.tasks as restrictive for insert to authenticated with check (public.project_ok(project_id));
create policy tasks_allowed_update on public.tasks as restrictive for update to authenticated
  using (public.project_ok(project_id) or assigned_to_id = public.my_member_id())
  with check (public.project_ok(project_id) or assigned_to_id = public.my_member_id());
create policy project_members_allowed on public.project_members as restrictive for select to authenticated using (public.project_ok(project_id));
create policy time_entries_allowed on public.time_entries as restrictive for select to authenticated
  using (public.project_ok(project_id) or member_id = public.my_member_id());
create policy reviews_allowed on public.management_reviews as restrictive for select to authenticated using (public.project_ok(project_id));
create policy reports_allowed on public.work_reports as restrictive for select to authenticated
  using (public.project_ok(project_id) or public.my_member_id() in (author_id, reviewer_id));
create policy events_allowed on public.calendar_events as restrictive for select to authenticated
  using (public.project_ok(project_id) or created_by = public.my_member_id() or public.my_member_id() = any(attendee_ids));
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
   where public.not_guest() and public.project_ok(p.id)
   group by p.id
$$;
create policy projects_may_delete on public.projects for delete to authenticated using (public.may_delete('projects') and public.project_ok(id));
create policy companies_may_delete on public.companies for delete to authenticated using (public.may_delete('companies'));

-- ---------------------------------------------------------------------
-- 3. Reminders. Each person's app asks for their own; the same reminder is never written twice.
-- ---------------------------------------------------------------------
alter table public.notifications add column dedupe text;
create unique index notifications_dedupe_uq on public.notifications (member_id, dedupe);
create or replace function public.make_reminders() returns void
language plpgsql security definer set search_path = public as $$
declare me uuid := public.my_member_id(); d date := public.today_pk();
begin
  if me is null then return; end if;
  insert into public.notifications (member_id, kind, title, body, link, dedupe)
  select me, 'reminder',
         case when t.due_date < d then 'Overdue since ' || to_char(t.due_date, 'DD-Mon-YYYY') when t.due_date = d then 'Due today' else 'Due tomorrow' end,
         t.task_code || ' · ' || t.title, '/tasks/' || t.task_code,
         case when t.due_date < d then 'late' when t.due_date = d then 'today' else 'tomorrow' end || ':' || t.id || ':' || t.due_date
    from public.tasks t join public.statuses s on s.id = t.status_id
   where t.assigned_to_id = me and not t.is_deleted and not s.is_closed and t.due_date <= d + 1
     and not exists (select 1 from public.task_quarantine q where q.task_id = t.id)
   order by t.due_date limit 50
  on conflict (member_id, dedupe) do nothing;
  if public.module_ok('events') then
    insert into public.notifications (member_id, kind, title, body, link, dedupe)
    select me, 'reminder', 'Coming up: ' || e.title, to_char(e.event_date, 'DD-Mon-YYYY') || coalesce(' · ' || e.location, ''), '/calendar', 'event:' || e.id || ':' || e.event_date
      from public.calendar_events e
     where (e.created_by = me or me = any(e.attendee_ids)) and e.event_date between d and d + e.reminder_days
    on conflict (member_id, dedupe) do nothing;
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 4. Voice messages: the words, the English text and suggested tasks
-- ---------------------------------------------------------------------
alter table public.voice_messages
  add column transcript text,
  add column english text,
  add column drafts jsonb not null default '[]' check (jsonb_typeof(drafts) = 'array'),
  add column tasks jsonb not null default '[]' check (jsonb_typeof(tasks) = 'array');
create table public.ai_usage (
  member_id uuid not null references public.team_members(id) on delete cascade,
  day date not null,
  used int not null default 0,
  primary key (member_id, day)
);
alter table public.ai_usage enable row level security;   -- no policies: only the functions below touch it
revoke all on public.ai_usage from anon, authenticated;

-- The caller's own voice message, or an error
create or replace function public.my_voice(p_id uuid) returns public.voice_messages
language plpgsql stable security definer set search_path = public as $$
declare v public.voice_messages; me uuid := public.my_member_id();
begin
  select * into v from public.voice_messages where id = p_id;
  if v.id is null or me is null or not public.not_guest() or not public.module_ok('voice')
     or not ((v.sender_id = me and not v.sender_removed) or (v.recipient_id = me and not v.recipient_removed)) then
    raise exception 'This voice message is not available to you';
  end if;
  return v;
end $$;
-- Called before the AI is used: checks access and counts against 30 a day per person
create or replace function public.voice_ai_start(p_id uuid) returns void
language plpgsql security definer set search_path = public as $$
declare v public.voice_messages; n int;
begin
  v := public.my_voice(p_id);
  if v.english is not null then raise exception 'This message already has its text'; end if;
  insert into public.ai_usage (member_id, day, used) values (public.my_member_id(), public.today_pk(), 1)
  on conflict (member_id, day) do update set used = ai_usage.used + 1 returning used into n;
  if n > 30 then raise exception 'You have reached today''s limit of 30 voice messages'; end if;
end $$;
create or replace function public.voice_ai_save(p_id uuid, p_transcript text, p_english text, p_drafts jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare v public.voice_messages;
begin
  v := public.my_voice(p_id);
  if v.english is not null then raise exception 'This message already has its text'; end if;
  if jsonb_typeof(p_drafts) is distinct from 'array' or jsonb_array_length(p_drafts) > 20 or length(p_drafts::text) > 20000 then raise exception 'Too many suggested tasks'; end if;
  update public.voice_messages set transcript = left(p_transcript, 10000), english = left(coalesce(p_english, ''), 10000), drafts = p_drafts where id = p_id;
end $$;
-- Remember a task made from suggestion number p_draft
create or replace function public.voice_task_made(p_id uuid, p_draft int, p_code text) returns void
language plpgsql security definer set search_path = public as $$
declare v public.voice_messages;
begin
  v := public.my_voice(p_id);
  if not exists (select 1 from public.tasks t where t.task_code = p_code and public.can_see_task(t.id)) then raise exception 'Task not found'; end if;
  if jsonb_array_length(v.tasks) >= 50 then return; end if;
  update public.voice_messages set tasks = tasks || jsonb_build_object('draft', p_draft, 'code', p_code) where id = p_id;
end $$;

-- ---------------------------------------------------------------------
-- 5. Function privileges
-- ---------------------------------------------------------------------
do $$ declare r record; begin
  for r in select p.oid::regprocedure as sig, p.proname from pg_proc p
            where p.pronamespace = 'public'::regnamespace and p.proname in ('admin_unclaimed','project_ok','can_see_task','can_add_subtask','project_stats',
              'make_reminders','my_voice','voice_ai_start','voice_ai_save','voice_task_made') loop
    execute format('revoke execute on function %s from public, anon', r.sig);
    if r.proname = 'my_voice' then execute format('revoke execute on function %s from authenticated', r.sig);
    else execute format('grant execute on function %s to authenticated', r.sig); end if;
  end loop;
end $$;
