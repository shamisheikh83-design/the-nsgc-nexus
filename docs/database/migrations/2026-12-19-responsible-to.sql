-- 2026-12-19: "Responsible To" (a team member) replaces the fixed Responsibility Group (Ehtisham / Sir Munir / Others).
begin;

alter table public.team_members add column if not exists responsible_to_id uuid references public.team_members(id) on delete set null;
alter table public.team_members drop constraint if exists team_members_responsible_not_self;
alter table public.team_members add constraint team_members_responsible_not_self
  check (responsible_to_id is null or responsible_to_id <> id);

-- keep today's meaning: people in the Ehtisham / Sir Munir groups become responsible to those two people
update public.team_members m set responsible_to_id = (select x.id from public.team_members x where x.short_code = 'EHT')
 where m.responsibility_group = 'Ehtisham' and m.short_code <> 'EHT';
update public.team_members m set responsible_to_id = (select x.id from public.team_members x where x.short_code = 'SM')
 where m.responsibility_group = 'Sir Munir' and m.short_code <> 'SM';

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
join public.priorities p on p.id = t.priority_id
cross join public.app_settings s
where not t.is_deleted;

grant select on public.tasks_v to authenticated;
alter table public.team_members drop column responsibility_group;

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

commit;
