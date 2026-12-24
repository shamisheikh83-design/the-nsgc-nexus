-- 2026-12-19: App Control roles (Super User / Admin / Member / Guest) separate from the functional role.
-- Director replaces Admin as a functional role. Run once; wrapped in a transaction.
begin;

alter table public.team_members add column if not exists access text not null default 'member';
alter table public.team_members drop constraint if exists team_members_role_check;
-- the previous Admin job role becomes Director with the Super User App Control role (no one loses access)
update public.team_members set access = 'super_user', role = 'director' where role = 'admin';
alter table public.team_members add constraint team_members_role_check
  check (role in ('director','manager','executive','assistant_manager','intern','user'));
alter table public.team_members drop constraint if exists team_members_access_check;
alter table public.team_members add constraint team_members_access_check
  check (access in ('super_user','admin','member','guest'));

create or replace function public.my_access() returns text
language sql stable security definer set search_path = public as
$$ select access from public.team_members where user_id = auth.uid() and is_active $$;

-- Permission tiers for the functional role. Director, Manager, Executive and Assistant Manager work at manager level
-- (see every task, create and assign); Intern and User work at user level (own tasks only). Change the mapping here only.
create or replace function public.role_tier(r text) returns text
language sql immutable as $$
  select case r when 'director' then 'manager' when 'manager' then 'manager'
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
drop trigger if exists team_members_guard on public.team_members;
create trigger team_members_guard before insert or update or delete on public.team_members
  for each row execute function public.guard_team_members();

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

drop policy if exists tasks_update on public.tasks;
create policy tasks_update on public.tasks for update to authenticated
  using (public.my_tier() <> 'guest' and (public.is_manager_or_admin() or assigned_to_id = public.my_member_id()))
  with check (public.my_tier() <> 'guest' and (public.is_manager_or_admin() or assigned_to_id = public.my_member_id()));
drop policy if exists task_updates_insert on public.task_updates;
create policy task_updates_insert on public.task_updates for insert to authenticated
  with check (public.can_see_task(task_id) and created_by = public.my_member_id() and public.my_tier() <> 'guest');

-- function privileges: signed-out callers get nothing, internal trigger functions are database-only
revoke execute on function public.my_access(), public.my_tier(), public.is_super_user(), public.guard_team_members() from public, anon;
grant execute on function public.my_access(), public.my_tier(), public.is_super_user() to authenticated;
revoke execute on function public.guard_team_members() from authenticated;

commit;
