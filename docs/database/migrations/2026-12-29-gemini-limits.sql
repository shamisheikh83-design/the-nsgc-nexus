-- Voice 2.6: how much of Google's limits (requests and tokens per minute, requests per day) this app has used, per Gemini model.
begin;

-- One line for each request Google answered. No person, message or text is kept, and lines go after two days.
create table public.ai_calls (
  id bigint generated always as identity primary key,
  at timestamptz not null default now(),
  model text not null check (length(model) between 1 and 80),
  tokens_in int not null default 0 check (tokens_in >= 0),
  refused boolean not null default false -- Google said "limit reached"
);
create index ai_calls_model_at on public.ai_calls (model, at desc);
alter table public.ai_calls enable row level security;
revoke all on public.ai_calls from public, anon, authenticated;

-- Google does not give its limits to apps: a Super User copies them from Google AI Studio.
create table public.ai_limits (
  model text primary key check (length(model) between 1 and 80),
  rpm int check (rpm between 1 and 1000000),
  tpm int check (tpm between 1 and 2000000000),
  rpd int check (rpd between 1 and 100000000)
);
alter table public.ai_limits enable row level security;
revoke all on public.ai_limits from public, anon, authenticated;

create function public.voice_ai_call(p_model text, p_tokens int, p_refused boolean) returns void
language plpgsql security definer set search_path to 'public' as $$
begin
  delete from public.ai_calls where at < now() - interval '2 days';
  insert into public.ai_calls (model, tokens_in, refused) values (p_model, greatest(coalesce(p_tokens, 0), 0), p_refused);
end $$;

-- Google counts a day from midnight Pacific time.
create function public.voice_ai_models() returns jsonb
language plpgsql stable security definer set search_path to 'public' as $$
declare d timestamptz := date_trunc('day', now() at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles';
begin
  if public.my_member_id() is null then raise exception 'Not signed in'; end if;
  return (select coalesce(jsonb_agg(x order by x.last_at desc nulls last, x.model), '[]') from (
    select m.model, l.rpm, l.tpm, l.rpd,
      count(c.id) filter (where not c.refused and c.at > now() - interval '1 minute') as minute,
      coalesce(sum(c.tokens_in) filter (where not c.refused and c.at > now() - interval '1 minute'), 0) as tokens,
      count(c.id) filter (where not c.refused and c.at >= d) as day,
      max(c.at) filter (where not c.refused) as last_at,
      max(c.at) filter (where c.refused and c.at >= d) as full_at
    from (select model from public.ai_limits union select model from public.ai_calls) m
    left join public.ai_limits l on l.model = m.model
    left join public.ai_calls c on c.model = m.model
    group by m.model, l.rpm, l.tpm, l.rpd) x);
end $$;

create function public.voice_ai_set_limits(p_model text, p_rpm int, p_tpm int, p_rpd int) returns void
language plpgsql security definer set search_path to 'public' as $$
declare old jsonb;
begin
  if not public.is_super_user() then raise exception 'Only a Super User can change this'; end if;
  select to_jsonb(l) into old from public.ai_limits l where model = p_model;
  if p_rpm is null and p_tpm is null and p_rpd is null then
    delete from public.ai_limits where model = p_model;
  else
    insert into public.ai_limits values (p_model, p_rpm, p_tpm, p_rpd)
    on conflict (model) do update set rpm = excluded.rpm, tpm = excluded.tpm, rpd = excluded.rpd;
  end if;
  insert into public.audit_log (entity, action, old_value, new_value, actor_id)
    values ('app_settings', 'Gemini limits', old,
            jsonb_build_object('model', p_model, 'rpm', p_rpm, 'tpm', p_tpm, 'rpd', p_rpd), public.my_member_id());
end $$;

revoke all on function public.voice_ai_call(text, int, boolean), public.voice_ai_models(),
  public.voice_ai_set_limits(text, int, int, int) from public, anon, authenticated;
grant execute on function public.voice_ai_models(), public.voice_ai_set_limits(text, int, int, int) to authenticated;
grant execute on function public.voice_ai_call(text, int, boolean) to service_role;
notify pgrst, 'reload schema';
commit;
