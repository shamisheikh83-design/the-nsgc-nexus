-- The NSGC Nexus: Generate Reports (one person has the report; others are informed) and the Planning fields of a task.
-- Apply once, after 2027-01-01-team-access.sql.
begin;

-- ---------------------------------------------------------------------
-- 1. Reports: who has it, who is informed
-- ---------------------------------------------------------------------
alter table public.work_reports
  add column if not exists informed_ids uuid[] not null default '{}',
  add column if not exists held_since timestamptz,                       -- since when the present holder has it
  add column if not exists updated_at timestamptz not null default now();
alter table public.work_reports drop constraint if exists work_reports_status_check;
-- saved: finished but sent to nobody to act on · updated: changed on its way · closed: read, the loop is closed
alter table public.work_reports add constraint work_reports_status_check
  check (status in ('draft','saved','submitted','forwarded','rerouted','updated','reverted','approved','closed'));
update public.work_reports r set held_since = coalesce((select max(h.at) from public.work_report_history h where h.report_id = r.id), r.created_at)
 where r.status in ('submitted','forwarded','rerouted','reverted') and r.held_since is null;

create or replace function public.report_waiting(st text) returns boolean
language sql immutable set search_path = public as $$ select st in ('submitted','forwarded','rerouted','updated') $$;
-- someone who can be given a report: active, not a guest, and the Reports page is not switched off for them
create or replace function public.can_take_report(p uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.team_members m where m.id = p and m.is_active and m.access <> 'guest'
    and (m.access in ('super_user','admin') or not exists (
      select 1 from public.member_permissions x where x.member_id = m.id and 'reports' = any(x.hidden_modules))))
$$;
-- had it earlier, or did something with it
create or replace function public.was_on_report(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.work_report_history h where h.report_id = rid and public.my_member_id() in (h.actor_id, h.to_id))
$$;
create or replace function public.can_see_report(rid uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select public.module_ok('reports') and exists (select 1 from public.work_reports r where r.id = rid and (
    public.my_member_id() = r.author_id
    or (r.status <> 'draft' and (public.my_member_id() = r.reviewer_id or public.my_member_id() = any(r.informed_ids)
        or public.was_on_report(r.id) or (public.is_manager_or_admin() and public.project_ok(r.project_id))))))
$$;
drop policy if exists reports_read on public.work_reports;
create policy reports_read on public.work_reports for select to authenticated using (public.can_see_report(id));
drop policy if exists reports_allowed on public.work_reports;
-- reports are written only through save_report and report_action
drop policy if exists reports_insert on public.work_reports;
drop policy if exists reports_update on public.work_reports;
revoke insert, update on public.work_reports from authenticated;
revoke insert, update, delete on public.work_report_history from authenticated;

-- tell everyone who has anything to do with the report (notify() leaves out the person who did it)
create or replace function public.notify_report(p_id uuid, p_title text) returns void
language sql security definer set search_path = public as $$
  select public.notify(w.m, 'report', p_title, r.title, '/report-desk?report=' || r.id)
    from public.work_reports r
    cross join lateral (
      select r.author_id as m union select r.reviewer_id union select unnest(r.informed_ids)
      union select h.actor_id from public.work_report_history h where h.report_id = r.id
      union select h.to_id from public.work_report_history h where h.report_id = r.id) w
   where r.id = p_id and w.m is not null
$$;

-- p_mode: draft  = keep it for the writer only
--         save   = send it to the reviewer and the informed; without a reviewer it is saved and nobody has to act
--         update = change the report where it is; if it was sent, everyone concerned is told
create or replace function public.save_report(p_id uuid, p_data jsonb, p_mode text, p_note text default null, p_seen timestamptz default null) returns uuid
language plpgsql security definer set search_path = public as $$
declare r public.work_reports; me uuid := public.my_member_id(); rev uuid; inf uuid[]; st text; sent boolean; m uuid; rid uuid := p_id;
begin
  if not (public.module_ok('reports') and public.not_guest()) then raise exception 'You don''t have permission to do that.'; end if;
  if p_mode not in ('draft','save','update') then raise exception 'Unknown action'; end if;
  if coalesce(btrim(p_data->>'title'), '') = '' then raise exception 'A title is required'; end if;
  rev := nullif(p_data->>'reviewer_id', '')::uuid;
  if p_id is not null then
    select * into r from public.work_reports where id = p_id for update;
    if r.id is null or not public.can_see_report(p_id) then raise exception 'Report not found'; end if;
    if r.status in ('approved','closed') then raise exception 'This report is closed. Reopen it first.'; end if;
    if public.report_waiting(r.status) then
      if p_mode <> 'update' then raise exception 'This report was already sent. Use Update.'; end if;
      if me not in (r.author_id, r.reviewer_id) then raise exception 'Only the writer or the person who has the report can change it'; end if;
      rev := r.reviewer_id;            -- a sent report moves on only by forwarding
    elsif me <> r.author_id then raise exception 'Only the writer can change this report'; end if;
    if p_mode = 'draft' and r.status <> 'draft' then raise exception 'This report is no longer a draft'; end if;
    if p_seen is not null and p_seen <> r.updated_at then
      raise exception 'Someone changed this report while you had it open. Close it, open it again and repeat your change.';
    end if;
  elsif p_mode = 'update' then raise exception 'Report not found';
  end if;
  select coalesce(array_agg(distinct x::uuid), '{}') into inf
    from jsonb_array_elements_text(coalesce(p_data->'informed_ids', '[]')) x
   where x::uuid is distinct from rev and x::uuid <> coalesce(r.author_id, me);
  if rev = coalesce(r.author_id, me) then raise exception 'Someone else has to review your report'; end if;
  if rev is not null and rev is distinct from r.reviewer_id and not public.can_take_report(rev) then raise exception 'The reviewer can''t open reports. Choose another person.'; end if;
  foreach m in array inf loop
    if not (m = any(coalesce(r.informed_ids, '{}'))) and not public.can_take_report(m) then
      raise exception '% can''t open reports. Take them out of Informed to.', (select full_name from public.team_members where id = m);
    end if;
  end loop;
  st := case when p_mode = 'draft' then 'draft'
             when p_mode = 'save' then case when rev is null then 'saved' else 'submitted' end
             when public.report_waiting(r.status) then 'updated' else r.status end;
  if p_id is null then
    insert into public.work_reports (title, author_id, status) values (btrim(p_data->>'title'), me, 'draft') returning id into rid;
  end if;
  update public.work_reports set
    title = btrim(p_data->>'title'),
    report_type = coalesce(nullif(p_data->>'report_type', ''), 'weekly'),
    period = nullif(btrim(p_data->>'period'), ''),
    project_id = nullif(p_data->>'project_id', '')::uuid,
    report_date = coalesce(nullif(p_data->>'report_date', '')::date, public.today_pk()),
    summary = nullif(btrim(p_data->>'summary'), ''),
    key_findings = nullif(btrim(p_data->>'key_findings'), ''),
    recommendations = nullif(btrim(p_data->>'recommendations'), ''),
    reviewer_id = rev, informed_ids = inf, status = st,
    held_since = case when p_mode = 'save' then case when rev is null then null else now() end else held_since end,
    updated_at = clock_timestamp()
   where id = rid;
  if p_mode = 'save' then
    insert into public.work_report_history (report_id, action, actor_id, to_id, note) values (rid, st, me, rev, nullif(btrim(p_note), ''));
    perform public.notify(rev, 'report', 'Report for you to act on', btrim(p_data->>'title'), '/report-desk?report=' || rid);
    foreach m in array inf loop
      perform public.notify(m, 'report', 'Report for your information', btrim(p_data->>'title'), '/report-desk?report=' || rid);
    end loop;
  elsif p_mode = 'update' and st <> 'draft' then
    insert into public.work_report_history (report_id, action, actor_id, note) values (rid, 'updated', me, nullif(btrim(p_note), ''));
    perform public.notify_report(rid, 'Report updated');
  end if;
  return rid;
end $$;

create or replace function public.report_action(p_id uuid, p_action text, p_to uuid default null, p_note text default null) returns void
language plpgsql security definer set search_path = public as $$
declare r public.work_reports; me uuid := public.my_member_id(); st text; act text; rev uuid; tell uuid; held timestamptz; note text := nullif(btrim(p_note), '');
begin
  if not (public.module_ok('reports') and public.not_guest()) then raise exception 'You don''t have permission to do that.'; end if;
  select * into r from public.work_reports where id = p_id for update;
  if r.id is null or not public.can_see_report(p_id) then raise exception 'Report not found'; end if;
  rev := r.reviewer_id; held := r.held_since;

  -- remarks and "seen" change nothing in the flow
  if p_action in ('remark','seen') then
    if r.status = 'draft' then raise exception 'This report is a draft'; end if;
    if r.status in ('approved','closed') and p_action = 'remark' then raise exception 'This report is closed. Reopen it first.'; end if;
    if p_action = 'remark' and note is null then raise exception 'Write your remarks first'; end if;
    if p_action = 'seen' and (me = r.author_id or exists (select 1 from public.work_report_history h
         where h.report_id = p_id and h.actor_id = me and h.action = 'seen' and h.at >= r.updated_at)) then return; end if;
    insert into public.work_report_history (report_id, action, actor_id, note) values (p_id, p_action, me, note);
    if p_action = 'remark' then
      perform public.notify(x, 'report', 'New remarks on a report', r.title, '/report-desk?report=' || p_id)
         from (select r.author_id as x union select case when public.report_waiting(r.status) then r.reviewer_id end) q;
    end if;
    return;
  end if;

  if p_action = 'reopen' then
    if r.status not in ('approved','closed') then raise exception 'This report is not closed'; end if;
    if not (me = r.author_id or public.is_super_user()) then raise exception 'Only the writer or a Super User can reopen a report'; end if;
    -- back to the last person who had it, or to the writer alone
    if rev is not null and public.can_take_report(rev) then st := 'submitted'; held := now(); tell := rev;
    else st := 'saved'; rev := null; held := null; tell := r.author_id; end if;
    act := 'reopened';
  else
    if not public.report_waiting(r.status) then raise exception 'This report is not waiting for anyone'; end if;
    -- only the person who has the report acts on it; an admin may pass it on when that person is away
    if me is distinct from r.reviewer_id and not (p_action = 'reroute' and public.is_admin() and me <> r.author_id) then
      raise exception 'Only the person who has the report can do that';
    end if;
    if p_action in ('forward','reroute') then
      if p_to is null or p_to in (r.author_id, r.reviewer_id) then raise exception 'Choose another person to send it to'; end if;
      if not public.can_take_report(p_to) then raise exception 'That person can''t open reports. Choose another person.'; end if;
      st := case p_action when 'forward' then 'forwarded' else 'rerouted' end; rev := p_to; tell := p_to; held := now();
    elsif p_action = 'revert' then
      if note is null then raise exception 'Say what needs to change'; end if;
      st := 'reverted'; tell := r.author_id; held := now();
    elsif p_action = 'approve' then st := 'approved'; tell := r.author_id; held := null;
    elsif p_action = 'read' then st := 'closed'; tell := r.author_id; held := null;
    else raise exception 'Unknown action'; end if;
    act := case when p_action = 'read' then 'read' else st end;
  end if;
  update public.work_reports set status = st, reviewer_id = rev, held_since = held,
         informed_ids = array_remove(informed_ids, rev), updated_at = clock_timestamp() where id = p_id;
  insert into public.work_report_history (report_id, action, actor_id, to_id, note) values (p_id, act, me, tell, note);
  perform public.notify(tell, 'report', case act when 'read' then 'Report read and closed' when 'forwarded' then 'Report forwarded to you'
    when 'rerouted' then 'Report sent to you' when 'reverted' then 'Report sent back to you' else 'Report ' || act end, r.title, '/report-desk?report=' || p_id);
  -- the person it was forwarded to may have been on the informed list: who wrote it still hears where it went
  if act in ('forwarded','rerouted') then
    perform public.notify(r.author_id, 'report', 'Your report was forwarded', r.title, '/report-desk?report=' || p_id);
  end if;
end $$;

-- ---------------------------------------------------------------------
-- 2. Planning of a task
-- ---------------------------------------------------------------------
alter table public.task_extras
  add column if not exists planned_finish date,
  add column if not exists actual_start date,
  add column if not exists estimated_hours numeric(7,2) check (estimated_hours is null or estimated_hours > 0),
  add column if not exists auto_progress boolean not null default false,
  add column if not exists depends_on uuid[] not null default '{}',
  add column if not exists risk text check (risk in ('low','medium','high')),
  add column if not exists risk_note text,
  add column if not exists done_when text;

create or replace function public.subtask_progress(tid uuid) returns int
language sql stable security definer set search_path = public as $$
  select coalesce(round(100.0 * count(*) filter (where s.is_done) / nullif(count(*), 0)), 0)::int from public.subtasks s where s.task_id = tid
$$;
create or replace function public.task_extras_check() returns trigger
language plpgsql security definer set search_path = public as $$
declare due date; d uuid;
begin
  if new.planned_finish is not null and new.start_date is not null and new.planned_finish < new.start_date then
    raise exception 'The planned finish is before the planned start';
  end if;
  -- checked only when the plan itself changes: a due date moved later must not block other edits
  if new.planned_finish is not null and (tg_op = 'INSERT' or new.planned_finish is distinct from old.planned_finish) then
    select t.due_date into due from public.tasks t where t.id = new.task_id;
    if due is not null and new.planned_finish > due then raise exception 'The planned finish is after the due date'; end if;
  end if;
  new.depends_on := coalesce((select array_agg(distinct x) from unnest(new.depends_on) x), '{}');
  if cardinality(new.depends_on) > 20 then raise exception 'A task can depend on at most 20 others'; end if;
  if tg_op = 'INSERT' or new.depends_on is distinct from old.depends_on then
    foreach d in array new.depends_on loop
      if d = new.task_id then raise exception 'A task can''t depend on itself'; end if;
      if not exists (select 1 from public.tasks where id = d) then raise exception 'Task not found'; end if;
      if exists (with recursive up(id) as (
            select d union select unnest(e.depends_on) from public.task_extras e join up on up.id = e.task_id)
          select 1 from up where id = new.task_id) then
        raise exception '% already waits for this task, directly or through others', (select task_code from public.tasks where id = d);
      end if;
    end loop;
  end if;
  if new.auto_progress then new.progress := public.subtask_progress(new.task_id); end if;
  return new;
end $$;
drop trigger if exists task_extras_check on public.task_extras;
create trigger task_extras_check before insert or update on public.task_extras for each row execute function public.task_extras_check();

create or replace function public.subtasks_progress() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update public.task_extras set progress = public.subtask_progress(task_id)
   where auto_progress and task_id = case when tg_op = 'DELETE' then old.task_id else new.task_id end;
  return null;
end $$;
drop trigger if exists subtasks_progress on public.subtasks;
create trigger subtasks_progress after insert or delete or update of is_done on public.subtasks for each row execute function public.subtasks_progress();

-- the first day a task is In Progress is its actual start
create or replace function public.task_started() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.statuses s where s.id = new.status_id and s.system_key = 'in_progress') then
    insert into public.task_extras (task_id, actual_start) values (new.id, case when new.source = 'imported' then null else public.today_pk() end)
    on conflict (task_id) do update set actual_start = excluded.actual_start
      where public.task_extras.actual_start is null and excluded.actual_start is not null;
  end if;
  return null;
end $$;
drop trigger if exists tasks_started on public.tasks;
create trigger tasks_started after insert or update of status_id on public.tasks for each row execute function public.task_started();

-- what a task waits for; the title only when the person may see that task
create or replace function public.task_blockers(tid uuid)
returns table (id uuid, task_code text, title text, is_open boolean)
language sql stable security definer set search_path = public as $$
  select t.id, t.task_code, case when public.can_see_task(t.id) then t.title end, not t.is_deleted and not s.is_closed
    from public.task_extras e join public.tasks t on t.id = any(e.depends_on) join public.statuses s on s.id = t.status_id
   where e.task_id = tid and public.can_see_task(tid)
   order by t.task_code
$$;

-- ---------------------------------------------------------------------
-- 3. Function privileges
-- ---------------------------------------------------------------------
revoke execute on function public.report_waiting(text), public.can_take_report(uuid), public.was_on_report(uuid), public.can_see_report(uuid),
  public.save_report(uuid, jsonb, text, text, timestamptz), public.report_action(uuid, text, uuid, text), public.task_blockers(uuid) from public, anon;
grant execute on function public.report_waiting(text), public.can_take_report(uuid), public.was_on_report(uuid), public.can_see_report(uuid),
  public.save_report(uuid, jsonb, text, text, timestamptz), public.report_action(uuid, text, uuid, text), public.task_blockers(uuid) to authenticated;
revoke execute on function public.notify_report(uuid, text), public.subtask_progress(uuid), public.task_extras_check(), public.subtasks_progress(), public.task_started()
  from public, anon, authenticated;
notify pgrst, 'reload schema';
commit;
