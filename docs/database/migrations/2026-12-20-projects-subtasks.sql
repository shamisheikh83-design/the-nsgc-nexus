-- 2026-12-20: Projects (linked to a company, assignable to a member), tasks linked to a project, and subtasks.
begin;

create table if not exists public.projects (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  company_id uuid not null references public.companies(id),    -- every project belongs to one company
  assigned_to_id uuid references public.team_members(id) on delete set null,   -- the project lead
  is_active boolean not null default true,
  sort_order int not null default 0
);
create index if not exists projects_company_idx on public.projects (company_id);
create index if not exists projects_assignee_idx on public.projects (assigned_to_id);

alter table public.projects enable row level security;
drop policy if exists projects_read on public.projects;
create policy projects_read on public.projects for select to authenticated using (true);
drop policy if exists projects_admin on public.projects;
create policy projects_admin on public.projects for all to authenticated using (public.is_admin()) with check (public.is_admin());

alter table public.tasks add column if not exists project_id uuid references public.projects(id);
create index if not exists tasks_project_idx on public.tasks (project_id);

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
drop trigger if exists tasks_project_chk on public.tasks;
create trigger tasks_project_chk before insert or update on public.tasks for each row execute function public.tasks_project_check();


-- ---------------------------------------------------------------------
-- Subtasks: any number per task, each with its own assignee. A subtask's assignee can add further subtasks
-- (to anyone); a task that has subtasks can only be closed by the person it is assigned to (or an admin).
-- ---------------------------------------------------------------------
create table if not exists public.subtasks (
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
create index if not exists subtasks_task_idx on public.subtasks (task_id);
create index if not exists subtasks_assignee_idx on public.subtasks (assigned_to_id) where not is_done;
alter table public.subtasks enable row level security;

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

drop policy if exists subtasks_read on public.subtasks;
create policy subtasks_read on public.subtasks for select to authenticated
  using (public.can_see_task(task_id) or assigned_to_id = public.my_member_id());
drop policy if exists subtasks_insert on public.subtasks;
create policy subtasks_insert on public.subtasks for insert to authenticated
  with check (created_by = public.my_member_id() and public.can_add_subtask(task_id));
drop policy if exists subtasks_update on public.subtasks;
create policy subtasks_update on public.subtasks for update to authenticated
  using (public.my_tier() <> 'guest' and (public.is_admin() or assigned_to_id = public.my_member_id()
         or created_by = public.my_member_id() or public.task_assignee(task_id) = public.my_member_id()))
  with check (public.my_tier() <> 'guest');
drop policy if exists subtasks_delete on public.subtasks;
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
drop trigger if exists subtasks_bi on public.subtasks;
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
drop trigger if exists subtasks_ai on public.subtasks;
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
drop trigger if exists tasks_close_rule on public.tasks;
create trigger tasks_close_rule before update on public.tasks for each row execute function public.guard_task_close();

drop policy if exists tasks_read on public.tasks;
create policy tasks_read on public.tasks for select to authenticated
  using (public.is_admin() or (not is_deleted and (public.is_manager_or_admin() or assigned_to_id = public.my_member_id() or public.has_subtask_on(id))));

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

drop view if exists public.tasks_v;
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

grant select on public.tasks_v to authenticated;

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

revoke execute on function public.has_subtask_on(uuid), public.task_assignee(uuid), public.can_add_subtask(uuid), public.can_see_task(uuid) from public, anon;
grant execute on function public.has_subtask_on(uuid), public.task_assignee(uuid), public.can_add_subtask(uuid), public.can_see_task(uuid) to authenticated;
revoke execute on function public.tasks_project_check(), public.subtasks_guard(), public.subtasks_log(), public.guard_task_close() from public, anon, authenticated;

commit;
