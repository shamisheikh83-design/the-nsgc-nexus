-- Dashboard 2.7: task counts per company and per project, for the company and project cards.
-- Only reads. Everything the older app uses is unchanged.
begin;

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

commit;
