-- Voice 2.4: one recording for several people, transcription in three styles, and tasks made from voice.
begin;

alter table public.voice_messages drop constraint if exists voice_messages_audio_path_key;
alter table public.voice_messages add constraint voice_messages_audio_path_recipient_key
  unique nulls not distinct (audio_path, recipient_id);
alter table public.voice_messages add column roman text;

alter table public.tasks drop constraint tasks_source_check;
alter table public.tasks add constraint tasks_source_check check (source in ('app', 'imported', 'voice'));

alter table public.app_settings
  add column ai_plan text not null default 'free' check (ai_plan in ('free', 'paid')),
  add column ai_daily_limit int not null default 10 check (ai_daily_limit between 1 and 500);
alter table public.ai_usage
  add column seconds int not null default 0,
  add column tokens bigint not null default 0;

-- The text and task links belong to the recording: everyone who gets it later sees them too, and nobody can send made-up ones.
create or replace function public.voice_fill() returns trigger
language plpgsql security definer set search_path to 'public' as $$
declare s public.voice_messages;
begin
  select * into s from public.voice_messages where audio_path = new.audio_path limit 1;
  new.roman := s.roman; new.transcript := s.transcript; new.english := s.english;
  new.drafts := coalesce(s.drafts, '[]'); new.tasks := coalesce(s.tasks, '[]');
  new.seconds := coalesce(s.seconds, new.seconds);
  return new;
end $$;
create trigger voice_fill before insert on public.voice_messages for each row execute function public.voice_fill();

drop function public.voice_ai_start(uuid);
create function public.voice_ai_start(p_id uuid) returns jsonb
language plpgsql security definer set search_path to 'public' as $$
declare v public.voice_messages; n int; s public.app_settings;
begin
  v := public.my_voice(p_id);
  if v.english is not null then raise exception 'This message already has its text'; end if;
  select * into s from public.app_settings;
  insert into public.ai_usage (member_id, day, used) values (public.my_member_id(), public.today_pk(), 1)
  on conflict (member_id, day) do update set used = ai_usage.used + 1 returning used into n;
  if n > s.ai_daily_limit then raise exception 'You have used today''s % voice transcriptions. Try again tomorrow.', s.ai_daily_limit; end if;
  return jsonb_build_object('path', v.audio_path, 'member', public.my_member_id(), 'plan', s.ai_plan, 'today', public.today_pk());
end $$;

-- Only the transcription service (service key) may store the result or give a failed try back.
drop function public.voice_ai_save(uuid, text, text, jsonb);
create function public.voice_ai_save(p_id uuid, p_member uuid, p_mix text, p_roman text, p_english text, p_drafts jsonb, p_tokens int) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v public.voice_messages;
begin
  select * into v from public.voice_messages where id = p_id;
  if v.id is null then raise exception 'Message not found'; end if;
  if jsonb_typeof(p_drafts) is distinct from 'array' or jsonb_array_length(p_drafts) > 20 then raise exception 'Too many suggested tasks'; end if;
  update public.voice_messages
     set transcript = left(p_mix, 20000), roman = left(p_roman, 20000), english = left(p_english, 20000), drafts = p_drafts
   where audio_path = v.audio_path and english is null;
  update public.ai_usage set seconds = seconds + v.seconds, tokens = tokens + greatest(p_tokens, 0)
   where member_id = p_member and day = public.today_pk();
end $$;
create function public.voice_ai_failed(p_member uuid) returns void
language sql security definer set search_path to 'public' as $$
  update public.ai_usage set used = greatest(used - 1, 0) where member_id = p_member and day = public.today_pk();
$$;

create or replace function public.voice_task_made(p_id uuid, p_draft integer, p_code text) returns void
language plpgsql security definer set search_path to 'public' as $$
declare v public.voice_messages;
begin
  v := public.my_voice(p_id);
  if not exists (select 1 from public.tasks t where t.task_code = p_code and public.can_see_task(t.id)) then raise exception 'Task not found'; end if;
  if jsonb_array_length(v.tasks) >= 50 or v.tasks @> jsonb_build_array(jsonb_build_object('code', p_code)) then return; end if;
  update public.voice_messages
     set tasks = tasks || jsonb_build_object('draft', p_draft, 'code', p_code, 'by', public.my_member_id(), 'at', now())
   where audio_path = v.audio_path;
end $$;

create function public.voice_ai_info() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare s public.app_settings; me uuid := public.my_member_id(); d date := public.today_pk(); m date := date_trunc('month', public.today_pk())::date;
begin
  if me is null then raise exception 'Not signed in'; end if;
  select * into s from public.app_settings;
  return jsonb_build_object('plan', s.ai_plan, 'limit', s.ai_daily_limit,
    'mine', coalesce((select used from public.ai_usage where member_id = me and day = d), 0),
    'today', coalesce((select sum(used) from public.ai_usage where day = d), 0),
    'month', (select jsonb_build_object('used', coalesce(sum(used), 0), 'seconds', coalesce(sum(seconds), 0), 'tokens', coalesce(sum(tokens), 0))
                from public.ai_usage where day >= m),
    'people', case when public.is_admin() then (select coalesce(jsonb_agg(x order by x.month desc, x.name), '[]') from (
        select t.full_name as name, coalesce(sum(u.used) filter (where u.day = d), 0) as today, sum(u.used) as month, sum(u.seconds) as seconds
          from public.ai_usage u join public.team_members t on t.id = u.member_id where u.day >= m group by t.id, t.full_name having sum(u.used) > 0) x) end);
end $$;

create function public.voice_ai_settings(p_plan text, p_limit int) returns void
language plpgsql security definer set search_path to 'public' as $$
declare s public.app_settings;
begin
  if not public.is_super_user() then raise exception 'Only a Super User can change this'; end if;
  select * into s from public.app_settings;
  update public.app_settings set ai_plan = p_plan, ai_daily_limit = p_limit where id;
  insert into public.audit_log (entity, action, old_value, new_value, actor_id)
    values ('app_settings', 'voice AI', jsonb_build_object('plan', s.ai_plan, 'limit', s.ai_daily_limit),
            jsonb_build_object('plan', p_plan, 'limit', p_limit), public.my_member_id());
end $$;

revoke all on function public.voice_fill(), public.voice_ai_start(uuid), public.voice_ai_info(), public.voice_ai_settings(text, int),
  public.voice_ai_save(uuid, uuid, text, text, text, jsonb, int), public.voice_ai_failed(uuid) from public, anon, authenticated;
grant execute on function public.voice_ai_start(uuid), public.voice_ai_info(), public.voice_ai_settings(text, int) to authenticated;
grant execute on function public.voice_ai_save(uuid, uuid, text, text, text, jsonb, int), public.voice_ai_failed(uuid) to service_role;
notify pgrst, 'reload schema';
commit;
