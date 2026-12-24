-- The NSGC Nexus: repeating tasks and task files. Apply once, after 2026-12-26-linked-reads.sql.
-- Needs a private storage bucket called "files" with a 20 MB limit per file (made with the storage tool, not here).

-- ---------------------------------------------------------------------
-- 1. Repeating tasks
-- ---------------------------------------------------------------------
create table public.task_series (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(btrim(title)) between 1 and 200),
  details text not null check (length(btrim(details)) > 0),
  category_id uuid not null references public.categories(id),
  company_id uuid not null references public.companies(id),
  project_id uuid references public.projects(id),
  assigned_to_id uuid not null references public.team_members(id),
  priority_id uuid not null references public.priorities(id),
  freq text not null check (freq in ('daily','weekly','monthly')),
  every int not null default 1 check (every between 1 and 12),
  days int[] not null default '{}' check (days <@ array[1,2,3,4,5,6,7]),   -- weekly only: 1 = Monday
  start_date date not null default public.today_pk(),
  until_date date,
  lead_days int not null default 0 check (lead_days between 0 and 14),
  is_active boolean not null default true,
  last_due date,
  next_due date,
  last_error text,
  created_by uuid references public.team_members(id),
  created_at timestamptz not null default now(),
  constraint weekly_needs_days check (freq <> 'weekly' or cardinality(days) > 0),
  constraint until_after_start check (until_date is null or until_date >= start_date)
);
-- One task per due date, whoever or whatever runs the schedule
create table public.task_series_tasks (
  series_id uuid not null references public.task_series(id) on delete cascade,
  due date not null,
  task_id uuid not null unique references public.tasks(id) on delete cascade,
  primary key (series_id, due)
);

-- First due date after p_after. A monthly task that starts on the 31st falls on the last day of shorter months.
create or replace function public.series_next(p_freq text, p_every int, p_days int[], p_start date, p_until date, p_after date) returns date
language sql immutable set search_path = public as $$
  select min(d) from (select greatest(p_after, p_start - 1) + g as d from generate_series(1, 400) g) x
   where (p_until is null or d <= p_until) and case p_freq
     when 'daily' then (d - p_start) % p_every = 0
     when 'weekly' then extract(isodow from d)::int = any(p_days)
       and ((date_trunc('week', d::timestamp)::date - date_trunc('week', p_start::timestamp)::date) / 7) % p_every = 0
     else extract(day from d) = least(extract(day from p_start), extract(day from date_trunc('month', d::timestamp) + interval '1 month' - interval '1 day'))
       and ((extract(year from d) * 12 + extract(month from d)) - (extract(year from p_start) * 12 + extract(month from p_start)))::int % p_every = 0
     end
$$;

create or replace function public.task_series_before() returns trigger
language plpgsql set search_path = public as $$   -- not SECURITY DEFINER: current_user must be the caller's role
declare fresh boolean := tg_op = 'INSERT';
begin
  if current_user in ('authenticated','anon') then      -- these are kept by the schedule, not typed in
    if tg_op = 'INSERT' then
      new.created_by := public.my_member_id(); new.last_due := null; new.created_at := now();
    else
      new.created_by := old.created_by; new.last_due := old.last_due; new.created_at := old.created_at; new.next_due := old.next_due;
    end if;
    new.last_error := null;
  end if;
  if new.project_id is not null then
    select company_id into new.company_id from public.projects where id = new.project_id;
    if new.company_id is null then raise exception 'Project not found'; end if;
  end if;
  if tg_op = 'UPDATE' then
    if new.last_due is distinct from old.last_due then
      new.next_due := public.series_next(new.freq, new.every, new.days, new.start_date, new.until_date, new.last_due);
      return new;
    end if;
    fresh := (new.freq, new.every, new.days, new.start_date, new.until_date) is distinct from (old.freq, old.every, old.days, old.start_date, old.until_date)
      or (new.is_active and not old.is_active);
  end if;
  if fresh then
    new.next_due := public.series_next(new.freq, new.every, new.days, new.start_date, new.until_date,
      greatest(public.today_pk() - 1, coalesce(new.last_due, public.today_pk() - 1)));
  end if;
  return new;
end $$;
create trigger task_series_bi before insert or update on public.task_series for each row execute function public.task_series_before();
create trigger task_series_audit after insert or update or delete on public.task_series for each row execute function public.pms_audit();

-- Makes every task that is due to appear. Dates missed while nothing ran give one task, for the newest missed date.
create or replace function public.run_task_series() returns int
language plpgsql security definer set search_path = public as $$
declare s public.task_series; d date; n date; tid uuid; made int := 0; today date := public.today_pk();
  c1 text := current_setting('request.jwt.claims', true); c2 text := current_setting('request.jwt.claim.sub', true);
begin
  if auth.uid() is not null and public.my_member_id() is null then return 0; end if;
  -- the schedule is the author, not whoever happened to open the app: history and notices follow from this
  perform set_config('request.jwt.claims', '', true), set_config('request.jwt.claim.sub', '', true);
  for s in select * from public.task_series where is_active and next_due - lead_days <= today order by next_due for update skip locked loop
    begin
      while s.next_due is not null and s.next_due - s.lead_days <= today loop
        d := s.next_due;
        loop
          n := public.series_next(s.freq, s.every, s.days, s.start_date, s.until_date, d);
          exit when n is null or n > today;
          d := n;
        end loop;
        if not exists (select 1 from public.team_members where id = s.assigned_to_id and is_active) then
          raise exception 'The person it is assigned to is no longer active';
        end if;
        insert into public.tasks (task_code, title, details, category_id, company_id, project_id, assigned_to_id, priority_id, status_id, raised_date, due_date, created_by, updated_by)
        values ('', s.title, s.details, s.category_id, s.company_id, s.project_id, s.assigned_to_id, s.priority_id,
          (select id from public.statuses where system_key = 'not_started'), least(d, today), d, s.created_by, s.created_by)
        returning id into tid;
        insert into public.task_series_tasks (series_id, due, task_id) values (s.id, d, tid);
        update public.task_series set last_due = d, last_error = null where id = s.id returning * into s;
        made := made + 1;
      end loop;
    exception when others then
      update public.task_series set last_error = left(sqlerrm, 300) where id = s.id;
    end;
  end loop;
  perform set_config('request.jwt.claims', coalesce(c1, ''), true), set_config('request.jwt.claim.sub', coalesce(c2, ''), true);
  return made;
end $$;

alter table public.task_series enable row level security;
alter table public.task_series_tasks enable row level security;
revoke all on public.task_series, public.task_series_tasks from anon, authenticated;
grant select, insert, update, delete on public.task_series to authenticated;
grant select on public.task_series_tasks to authenticated;
create policy task_series_read on public.task_series for select to authenticated
  using ((public.is_manager_or_admin() and public.project_ok(project_id)) or assigned_to_id = public.my_member_id());
create policy task_series_insert on public.task_series for insert to authenticated
  with check (public.is_manager_or_admin() and public.project_ok(project_id));
create policy task_series_update on public.task_series for update to authenticated
  using (public.is_manager_or_admin() and public.project_ok(project_id)) with check (public.is_manager_or_admin() and public.project_ok(project_id));
create policy task_series_delete on public.task_series for delete to authenticated
  using (public.is_manager_or_admin() and public.project_ok(project_id));
create policy task_series_tasks_read on public.task_series_tasks for select to authenticated using (public.can_see_task(task_id));

-- ---------------------------------------------------------------------
-- 2. Files on a task. The file sits at <task id>/<login id>/<random id>.<ext> in the private bucket "files".
-- ---------------------------------------------------------------------
create table public.task_files (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  name text not null check (length(btrim(name)) between 1 and 200),
  path text not null unique,
  size bigint not null check (size between 1 and 20971520),
  mime text not null default '' check (length(mime) <= 150),
  uploaded_by uuid not null references public.team_members(id),
  created_at timestamptz not null default now()
);
create index task_files_task_idx on public.task_files (task_id, created_at);

create or replace function public.can_attach(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.not_guest() and public.can_see_task(tid) and not public.is_quarantined(tid)
    and exists (select 1 from public.tasks where id = tid and not is_deleted), false)
$$;
create or replace function public.file_path_ok(p text) returns boolean
language sql immutable as $$
  select p ~ '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}/[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}(\.[a-z0-9]{1,10})?$'
$$;
create or replace function public.can_add_file(p text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.file_path_ok(p) or split_part(p, '/', 2) is distinct from auth.uid()::text then return false; end if;
  return public.can_attach(split_part(p, '/', 1)::uuid)
    and (select count(*) from public.task_files where task_id = split_part(p, '/', 1)::uuid) < 50;
end $$;
-- A stored file with no row (an upload or removal that broke off) can be cleaned up by its uploader or a manager
create or replace function public.can_clear_file(p text) returns boolean
language plpgsql stable security definer set search_path = public as $$
begin
  if not public.file_path_ok(p) or exists (select 1 from public.task_files where path = p) then return false; end if;
  return coalesce(public.can_attach(split_part(p, '/', 1)::uuid) and (split_part(p, '/', 2) = auth.uid()::text or public.is_manager_or_admin()), false);
end $$;
create or replace function public.can_open_file(p text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.task_files f where f.path = p and public.can_see_task(f.task_id)) or public.can_clear_file(p)
$$;

create or replace function public.task_files_log() returns trigger
language plpgsql security definer set search_path = public as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id = coalesce(new.task_id, old.task_id);
  if t.id is null then return null; end if;
  if tg_op = 'INSERT' then perform public.log_event(t, 'field_changed', 'File added: ' || new.name, 'File', null, new.name);
  else perform public.log_event(t, 'field_changed', 'File removed: ' || old.name, 'File', old.name, null); end if;
  return null;
end $$;
create trigger task_files_quarantine before insert or delete on public.task_files for each row execute function public.guard_quarantine();
create trigger task_files_log after insert or delete on public.task_files for each row execute function public.task_files_log();

alter table public.task_files enable row level security;
revoke all on public.task_files from anon, authenticated;
grant select, insert, delete on public.task_files to authenticated;
create policy task_files_read on public.task_files for select to authenticated using (public.can_see_task(task_id));
create policy task_files_insert on public.task_files for insert to authenticated
  with check (uploaded_by = public.my_member_id() and split_part(path, '/', 1) = task_id::text and public.can_add_file(path));
create policy task_files_delete on public.task_files for delete to authenticated
  using (public.can_attach(task_id) and (uploaded_by = public.my_member_id() or public.is_manager_or_admin()));

create policy files_upload on storage.objects for insert to authenticated with check (bucket_id = 'files' and public.can_add_file(name));
create policy files_open on storage.objects for select to authenticated using (bucket_id = 'files' and public.can_open_file(name));
create policy files_remove on storage.objects for delete to authenticated using (bucket_id = 'files' and public.can_clear_file(name));

-- ---------------------------------------------------------------------
-- 3. Function privileges
-- ---------------------------------------------------------------------
do $$ declare r record; begin
  for r in select p.oid::regprocedure as sig, p.proname from pg_proc p where p.pronamespace = 'public'::regnamespace and p.proname in
    ('series_next','task_series_before','run_task_series','can_attach','file_path_ok','can_add_file','can_clear_file','can_open_file','task_files_log') loop
    execute format('revoke execute on function %s from public, anon', r.sig);
    if r.proname in ('task_series_before','task_files_log') then execute format('revoke execute on function %s from authenticated', r.sig);
    else execute format('grant execute on function %s to authenticated', r.sig); end if;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 4. Run the schedule every hour. Without pg_cron the app still runs it whenever someone has it open.
-- ---------------------------------------------------------------------
do $$ begin
  execute 'create extension if not exists pg_cron with schema pg_catalog';
  execute $c$select cron.schedule('nexus-repeating-tasks', '5 * * * *', 'select public.run_task_series()')$c$;
exception when others then
  raise notice 'pg_cron is not available: %', sqlerrm;
end $$;
