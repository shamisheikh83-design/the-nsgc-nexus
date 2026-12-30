begin;
-- A deleted task stays in the database (its history is kept), so it must not hold on to a project or company for ever.
-- Deleting the project unlinks its deleted tasks; deleting the company hands them to the default company.
-- Tasks that are not deleted still block both.
create or replace function public.release_deleted_tasks() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_table_name = 'projects' then
    update public.tasks set project_id = null where project_id = old.id and is_deleted;
  elsif not exists (select 1 from public.projects where company_id = old.id)
    and not exists (select 1 from public.tasks where company_id = old.id and not is_deleted) then
    update public.tasks set company_id = (select id from public.companies where is_default)
     where company_id = old.id and is_deleted;
  end if;
  return old;
end $$;
drop trigger if exists projects_release_tasks on public.projects;
create trigger projects_release_tasks before delete on public.projects for each row execute function public.release_deleted_tasks();
drop trigger if exists companies_release_tasks on public.companies;
create trigger companies_release_tasks before delete on public.companies for each row execute function public.release_deleted_tasks();
revoke execute on function public.release_deleted_tasks() from public, anon, authenticated;
commit;
