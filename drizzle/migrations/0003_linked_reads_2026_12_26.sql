-- The NSGC Nexus: only linked, active team members read the lookups. Apply once, after 2026-12-25-pms-part2.sql.
-- Same reading rights as before for the team; someone who only signed up reads nothing.
do $$ declare t text; begin
  foreach t in array array['companies','projects','categories','priorities','statuses','team_members','app_settings'] loop
    execute format('alter policy %I on public.%I using ((select public.my_member_id()) is not null)', t || '_read', t);
  end loop;
end $$;
