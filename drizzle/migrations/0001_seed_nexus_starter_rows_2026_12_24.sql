-- Starter rows for an empty database (the same ones schema.sql ends with). Run once.
insert into public.priorities (name, rank, color) values ('High',1,'#d9534f'),('Medium',2,'#d99a35'),('Low',3,'#8792a2');
insert into public.statuses (name, is_closed, color, sort_order, system_key) values
  ('Not Started', false, '#8792a2', 1, 'not_started'), ('In Progress', false, '#4388d6', 2, 'in_progress'),
  ('Pending', false, '#d99a35', 3, 'pending'), ('Waiting on Others', false, '#d99a35', 4, 'waiting'),
  ('On Hold', false, '#8792a2', 5, 'on_hold'), ('Completed', true, '#26966f', 6, 'completed'),
  ('Shifted to MJT', true, '#8792a2', 7, 'shifted_mjt'), ('Cancelled', true, '#8792a2', 8, 'cancelled');
insert into public.categories (name, icon, color, sort_order) values
  ('Admin & Ops','Briefcase','#4388d6',1), ('Branding & Marketing','Megaphone','#d99a35',2),
  ('Sales & Reports','TrendingUp','#26966f',3), ('Finance & Bills','Wallet','#344b68',4),
  ('IT & Systems','Monitor','#8792a2',5), ('HR & Team','Users','#4388d6',6), ('Reminders','Bell','#d9534f',7);
insert into public.companies (name, short_code, sort_order, is_default) values ('Default Company','DEF',1,true);
insert into public.team_members (full_name, short_code, role, access) values
  ('Ehtisham','EHT','director','super_user'), ('Sir Munir','SM','director','super_user');
insert into public.app_settings default values;
