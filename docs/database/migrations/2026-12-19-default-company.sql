-- 2026-12-19: Default Company moves onto the companies themselves; Default Assignee is removed.
begin;

alter table public.companies add column if not exists is_default boolean not null default false;
update public.companies set is_default = true
 where id = (select default_company_id from public.app_settings limit 1);
update public.companies set is_default = true
 where id = (select c.id from public.companies c where c.is_active order by c.sort_order, c.name limit 1)
   and not exists (select 1 from public.companies x where x.is_default);
create unique index if not exists companies_one_default on public.companies (is_default) where is_default;

-- Exactly one default company: turning it on elsewhere moves it; the default can't be unset, deactivated or deleted.
create or replace function public.guard_companies() returns trigger
language plpgsql set search_path = public as $$
begin
  if pg_trigger_depth() > 1 then return coalesce(new, old); end if;   -- the move below fires this trigger on the other row
  if tg_op = 'DELETE' then
    if old.is_default then raise exception 'Make another company the default before deleting this one'; end if;
    return old;
  end if;
  if tg_op = 'INSERT' and not new.is_default and not exists (select 1 from public.companies where is_default) then
    new.is_default := true;                                           -- the first company is the default
  end if;
  if new.is_default then
    if not new.is_active then raise exception 'Make another company the default before deactivating this one'; end if;
    update public.companies set is_default = false where is_default and id <> new.id;
  elsif tg_op = 'UPDATE' and old.is_default then
    raise exception 'Choose another company as the default instead';
  end if;
  return new;
end $$;
drop trigger if exists companies_guard on public.companies;
create trigger companies_guard before insert or update or delete on public.companies
  for each row execute function public.guard_companies();

alter table public.app_settings drop column if exists default_company_id;
alter table public.app_settings drop column if exists default_assignee_id;

revoke execute on function public.guard_companies() from public, anon, authenticated;

commit;
