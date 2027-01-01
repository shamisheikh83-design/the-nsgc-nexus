-- The NSGC Nexus: refresh time for every open screen, and the quota monitor. Both are for Super Users to set.
-- Apply once, after 2027-01-02-report-flow-planning.sql.
begin;

-- ---------------------------------------------------------------------
-- 1. Settings
-- ---------------------------------------------------------------------
alter table public.app_settings
  add column if not exists refresh_seconds int not null default 30 check (refresh_seconds in (0, 15, 30, 60, 300)),   -- 0 = off
  add column if not exists quota_limits jsonb not null default '{}' check (jsonb_typeof(quota_limits) = 'object');
create or replace function public.guard_refresh_settings() returns trigger
language plpgsql set search_path = public as $$   -- not SECURITY DEFINER: current_user must be the caller's role
begin
  if current_user in ('authenticated','anon') and not coalesce(public.is_super_user(), false)
     and (new.refresh_seconds is distinct from old.refresh_seconds or new.quota_limits is distinct from old.quota_limits) then
    raise exception 'Only a Super User can change the refresh time and the quota limits';
  end if;
  return new;
end $$;
drop trigger if exists app_settings_refresh_guard on public.app_settings;
create trigger app_settings_refresh_guard before update on public.app_settings for each row execute function public.guard_refresh_settings();

-- ---------------------------------------------------------------------
-- 2. "Has anything changed?" One small row for every transaction that changed something.
--    The answer is the newest row and the number of rows, so a change that is saved late is never missed.
--    Nobody waits for anybody: there is no shared counter to lock.
-- ---------------------------------------------------------------------
create table if not exists public.app_changes (
  tx bigint primary key,
  at timestamptz not null default now()
);
create index if not exists app_changes_at_idx on public.app_changes (at);
alter table public.app_changes enable row level security;
revoke all on public.app_changes from public, anon, authenticated;
create or replace function public.note_change() returns trigger
language plpgsql security definer set search_path = public as $$
declare t bigint := (pg_current_xact_id()::text)::bigint;
begin
  insert into public.app_changes (tx) values (t) on conflict do nothing;
  if found and t % 200 = 0 then delete from public.app_changes where at < now() - interval '2 days'; end if;
  return null;
end $$;
do $$ declare t text; begin
  foreach t in array array['tasks','subtasks','task_updates','task_extras','task_files','task_quarantine','task_series','companies','projects','project_members',
    'categories','priorities','statuses','team_members','departments','member_permissions','app_settings','time_entries','attendance','evaluations',
    'evaluation_ratings','evaluation_templates','template_criteria','management_reviews','work_reports','work_report_history','calendar_events','voice_messages'] loop
    execute format('drop trigger if exists %I on public.%I', t || '_changed', t);
    execute format('create trigger %I after insert or update or delete on public.%I for each row execute function public.note_change()', t || '_changed', t);
  end loop;
end $$;
create or replace function public.pulse() returns jsonb
language sql stable security definer set search_path = public as $$
  select case when public.my_member_id() is null then null else jsonb_build_object(
    'mark', (select coalesce(max(tx), 0) || '-' || count(*) from public.app_changes),
    'seconds', (select refresh_seconds from public.app_settings)) end
$$;

-- ---------------------------------------------------------------------
-- 3. Quota monitor
-- ---------------------------------------------------------------------
create or replace function public.quota_info() returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare m timestamptz := date_trunc('month', now() at time zone 'UTC') at time zone 'UTC';   -- quotas run on UTC months
  n int;
begin
  if not coalesce(public.is_super_user(), false) then raise exception 'Only a Super User can see the quotas'; end if;
  -- signed in this month, or stayed signed in and used the app
  select count(*) into n from auth.users u where u.last_sign_in_at >= m;
  if to_regclass('auth.sessions') is not null then
    execute 'select count(*) from (select id from auth.users where last_sign_in_at >= $1
             union select user_id from auth.sessions where coalesce(refreshed_at at time zone ''UTC'', created_at) >= $1) x' into n using m;
  end if;
  return jsonb_build_object(
    'database_bytes', pg_database_size(current_database()),
    'files_bytes', (select coalesce(sum((o.metadata->>'size')::bigint), 0) from storage.objects o),
    'people', n,
    'voice_calls', (select count(*) from public.ai_calls c where c.at >= m),
    'limits', (select quota_limits from public.app_settings));
end $$;
-- One bell message per quota, level and month for every Super User. The numbers come from a Super User's own app.
create or replace function public.quota_alert(p_key text, p_level int, p_body text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(public.is_super_user(), false) then raise exception 'Only a Super User can do that'; end if;
  if p_level not in (70, 90) or p_key !~ '^[a-z_]{2,40}$' or length(p_body) > 200 then raise exception 'Unknown quota'; end if;
  insert into public.notifications (member_id, kind, title, body, link, dedupe)
  select m.id, 'quota', case p_level when 90 then 'Quota almost used up' else 'Quota above 70%' end, p_body, '/settings?section=refresh',
         'quota:' || p_key || ':' || p_level || ':' || to_char(now() at time zone 'UTC', 'YYYY-MM')
    from public.team_members m where m.access = 'super_user' and m.is_active
  on conflict (member_id, dedupe) do nothing;
end $$;

revoke execute on function public.note_change(), public.guard_refresh_settings() from public, anon, authenticated;
revoke execute on function public.pulse(), public.quota_info(), public.quota_alert(text, int, text) from public, anon;
grant execute on function public.pulse(), public.quota_info(), public.quota_alert(text, int, text) to authenticated;
notify pgrst, 'reload schema';
commit;
