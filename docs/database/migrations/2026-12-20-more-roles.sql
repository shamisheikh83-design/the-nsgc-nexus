-- Three more functional roles: CEO, COO and Managing Director (manager tier, like Director).
begin;

alter table public.team_members drop constraint if exists team_members_role_check;
alter table public.team_members add constraint team_members_role_check
  check (role in ('ceo','coo','managing_director','director','manager','executive','assistant_manager','intern','user'));

create or replace function public.role_tier(r text) returns text
language sql immutable as $$
  select case r when 'ceo' then 'manager' when 'coo' then 'manager' when 'managing_director' then 'manager'
                when 'director' then 'manager' when 'manager' then 'manager'
                when 'executive' then 'manager' when 'assistant_manager' then 'manager'
                else 'user' end
$$;

commit;
