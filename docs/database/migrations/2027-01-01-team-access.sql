-- The NSGC Nexus: everyone sees all tasks; what a person may CHANGE follows from their access level, not from their job.
-- Apply once, after 2026-12-31-release-deleted-tasks.sql.
begin;

-- ---------------------------------------------------------------------
-- 1. Access levels: Super User, Admin, Manager, Member, Guest. The role is only the job.
-- ---------------------------------------------------------------------
alter table public.team_members drop constraint if exists team_members_access_check;
alter table public.team_members add constraint team_members_access_check
  check (access in ('super_user','admin','manager','member','guest'));
-- until now a Member with one of these roles worked as a manager: they keep exactly the rights they had
update public.team_members set access = 'manager'
 where access = 'member' and role in ('ceo','coo','managing_director','director','manager','executive','assistant_manager');

create or replace function public.my_tier() returns text
language sql stable security definer set search_path = public as $$
  select case m.access when 'super_user' then 'admin' when 'admin' then 'admin'
                       when 'manager' then 'manager' when 'guest' then 'guest' else 'user' end
    from public.team_members m where m.user_id = auth.uid() and m.is_active
$$;
drop function if exists public.role_tier(text);

-- Only a Super User gives or changes an access level; an Admin's new team member starts as a Member.
create or replace function public.guard_team_members() returns trigger
language plpgsql set search_path = public as $$   -- not SECURITY DEFINER: current_user must be the caller's role
declare actor text;
begin
  if current_user in ('authenticated','anon') then
    actor := public.my_access();
    if actor is distinct from 'super_user' then
      if tg_op = 'INSERT' then
        if new.access <> 'member' then raise exception 'Only a Super User can choose an access level'; end if;
      elsif tg_op = 'DELETE' then
        if old.access in ('super_user','admin') then raise exception 'Only a Super User can remove an Admin or Super User'; end if;
      else
        if old.access = 'super_user' then raise exception 'Only a Super User can change a Super User'; end if;
        if new.access is distinct from old.access then raise exception 'Only a Super User can change an access level'; end if;
        if old.access = 'admin' and new.is_active is distinct from old.is_active then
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

-- ---------------------------------------------------------------------
-- 2. Companies and projects are ON for everyone; a Super User switches single ones OFF for a person.
--    New companies and projects are therefore on by themselves. (allowed_project_ids is no longer read.)
-- ---------------------------------------------------------------------
alter table public.member_permissions
  add column if not exists hidden_company_ids uuid[] not null default '{}',
  add column if not exists hidden_project_ids uuid[] not null default '{}';
update public.member_permissions x
   set hidden_project_ids = coalesce((select array_agg(p.id) from public.projects p where not (p.id = any(x.allowed_project_ids))), '{}')
 where cardinality(x.allowed_project_ids) > 0;
alter table public.member_permissions drop constraint if exists member_permissions_hidden_modules_check;
alter table public.member_permissions add constraint member_permissions_hidden_modules_check
  check (hidden_modules <@ array['companies','projects','time','attendance','evaluations','reviews','reports','events','checklists','voice']);

create or replace function public.company_ok(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select c is null or public.is_admin() or not exists (
    select 1 from public.member_permissions x where x.member_id = public.my_member_id() and c = any(x.hidden_company_ids))
$$;
-- a project is off when it, or its company, is off
create or replace function public.project_ok(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select p is null or public.is_admin() or not exists (
    select 1 from public.member_permissions x where x.member_id = public.my_member_id()
       and (p = any(x.hidden_project_ids)
            or exists (select 1 from public.projects j where j.id = p and j.company_id = any(x.hidden_company_ids))))
$$;
create or replace function public.work_ok(c uuid, p uuid) returns boolean
language sql stable security definer set search_path = public as $$ select public.company_ok(c) and public.project_ok(p) $$;
-- The same two lists as arrays, so that a long task list reads them once and not once for every task
create or replace function public.my_hidden(what text) returns uuid[]
language sql stable security definer set search_path = public as $$
  select case when public.is_admin() then '{}'::uuid[] else coalesce((
    select case what when 'company' then x.hidden_company_ids
      else x.hidden_project_ids || array(select j.id from public.projects j where j.company_id = any(x.hidden_company_ids)) end
    from public.member_permissions x where x.member_id = public.my_member_id()), '{}') end
$$;
-- What someone works on always shows, with its project and company, even when those are switched off for them
create or replace function public.my_project(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.projects j where j.id = p and public.my_member_id() in (j.assigned_to_id, j.director_id))
      or exists (select 1 from public.project_members m where m.project_id = p and m.member_id = public.my_member_id())
      or exists (select 1 from public.tasks t where t.project_id = p and not t.is_deleted
                    and (t.assigned_to_id = public.my_member_id() or public.has_subtask_on(t.id)))
$$;
create or replace function public.my_company(c uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.tasks t where t.company_id = c and not t.is_deleted
                    and (t.assigned_to_id = public.my_member_id() or public.has_subtask_on(t.id)))
      or exists (select 1 from public.projects j where j.company_id = c and public.my_project(j.id))
$$;

drop policy if exists projects_allowed on public.projects;
create policy projects_allowed on public.projects as restrictive for select to authenticated
  using ((select public.my_member_id()) is not null and (public.project_ok(id) or public.my_project(id)));
drop policy if exists companies_allowed on public.companies;
create policy companies_allowed on public.companies as restrictive for select to authenticated
  using (public.company_ok(id) or public.my_company(id));

-- ---------------------------------------------------------------------
-- 3. Everyone SEES every task (except in companies and projects switched off for them)
-- ---------------------------------------------------------------------
create or replace function public.can_see_task(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_member_id() is not null and (
    exists (select 1 from public.tasks t where t.id = tid and (
      ((public.is_manager_or_admin() or not t.is_deleted) and public.work_ok(t.company_id, t.project_id))
      or t.assigned_to_id = public.my_member_id()))
    or public.has_subtask_on(tid))
$$;
drop policy if exists tasks_read on public.tasks;
create policy tasks_read on public.tasks for select to authenticated
  using ((select public.is_admin()) or (not is_deleted and (select public.my_member_id()) is not null));
drop policy if exists tasks_allowed on public.tasks;
create policy tasks_allowed on public.tasks as restrictive for select to authenticated
  using (not (coalesce(company_id = any((select public.my_hidden('company'))::uuid[]), false) or coalesce(project_id = any((select public.my_hidden('project'))::uuid[]), false))
         or assigned_to_id = (select public.my_member_id()) or public.has_subtask_on(id));

-- ---------------------------------------------------------------------
-- 4. ... but CHANGES it only when it is their work, or as a Manager or Admin.
--    can_add_subtask() is that test: managers, the task's owner and people with a subtask on it; never a guest.
-- ---------------------------------------------------------------------
create or replace function public.can_add_subtask(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.my_tier() <> 'guest' and exists (select 1 from public.tasks t where t.id = tid and not t.is_deleted and (
    (public.is_manager_or_admin() and public.work_ok(t.company_id, t.project_id)) or t.assigned_to_id = public.my_member_id() or public.has_subtask_on(tid)))
$$;
drop policy if exists tasks_allowed_write on public.tasks;
create policy tasks_allowed_write on public.tasks as restrictive for insert to authenticated with check (public.work_ok(company_id, project_id));
drop policy if exists tasks_allowed_update on public.tasks;
create policy tasks_allowed_update on public.tasks as restrictive for update to authenticated
  using (public.work_ok(company_id, project_id) or assigned_to_id = public.my_member_id())
  with check (public.work_ok(company_id, project_id) or assigned_to_id = public.my_member_id());
drop policy if exists task_updates_insert on public.task_updates;
create policy task_updates_insert on public.task_updates for insert to authenticated
  with check (public.can_add_subtask(task_id) and created_by = public.my_member_id());
drop policy if exists time_insert on public.time_entries;
create policy time_insert on public.time_entries for insert to authenticated
  with check (public.module_ok('time') and public.not_guest() and (member_id = public.my_member_id() or public.is_admin())
              and (task_id is null or public.can_add_subtask(task_id)));
drop policy if exists time_update on public.time_entries;
create policy time_update on public.time_entries for update to authenticated
  using (public.module_ok('time') and public.not_guest() and (member_id = public.my_member_id() or public.is_admin()))
  with check (public.not_guest() and (member_id = public.my_member_id() or public.is_admin()) and (task_id is null or public.can_add_subtask(task_id)));
create or replace function public.can_attach(tid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.can_add_subtask(tid) and not public.is_quarantined(tid), false)
$$;
drop policy if exists task_series_read on public.task_series;
create policy task_series_read on public.task_series for select to authenticated
  using ((public.is_manager_or_admin() and public.work_ok(company_id, project_id)) or assigned_to_id = public.my_member_id());
drop policy if exists task_series_insert on public.task_series;
create policy task_series_insert on public.task_series for insert to authenticated
  with check (public.is_manager_or_admin() and public.work_ok(company_id, project_id));
drop policy if exists task_series_update on public.task_series;
create policy task_series_update on public.task_series for update to authenticated
  using (public.is_manager_or_admin() and public.work_ok(company_id, project_id)) with check (public.is_manager_or_admin() and public.work_ok(company_id, project_id));
drop policy if exists task_series_delete on public.task_series;
create policy task_series_delete on public.task_series for delete to authenticated
  using (public.is_manager_or_admin() and public.work_ok(company_id, project_id));

-- ---------------------------------------------------------------------
-- 5. Function privileges: signed-out callers get nothing
-- ---------------------------------------------------------------------
revoke execute on function public.company_ok(uuid), public.project_ok(uuid), public.work_ok(uuid,uuid), public.my_hidden(text), public.my_project(uuid), public.my_company(uuid),
  public.can_see_task(uuid), public.can_add_subtask(uuid), public.can_attach(uuid), public.my_tier() from public, anon;
grant execute on function public.company_ok(uuid), public.project_ok(uuid), public.work_ok(uuid,uuid), public.my_hidden(text), public.my_project(uuid), public.my_company(uuid),
  public.can_see_task(uuid), public.can_add_subtask(uuid), public.can_attach(uuid), public.my_tier() to authenticated;
revoke execute on function public.guard_team_members() from public, anon, authenticated;
-- the API must know the two new columns straight away
notify pgrst, 'reload schema';
commit;
