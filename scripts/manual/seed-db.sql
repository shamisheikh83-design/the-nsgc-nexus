-- Made-up company for the screenshots of the modules that need the database (see shoot-db.cjs).
-- Run on an EMPTY TEST database only, after docs/database: it renames and deletes people and tasks.
begin;
create or replace function pg_temp.m(c text) returns uuid language sql as $$ select id from team_members where short_code = c $$;
create or replace function pg_temp.act(c text) returns void language sql as $$
  select set_config('request.jwt.claims', json_build_object('sub', (select user_id from team_members where short_code = c), 'role', 'authenticated')::text, true) $$;
set local session_replication_role = replica;
delete from activity_log; delete from task_updates; delete from subtasks; delete from tasks;
set local session_replication_role = origin;
alter table team_members disable trigger user;
update team_members set full_name='Aisha Raza', short_code='AR', role='ceo', email='aisha@northwind.example', seniority=100, leadership_role='Chief Executive' where short_code='EHT';
update team_members set full_name='Omar Farooq', short_code='OF', role='coo', access='admin', email='omar@northwind.example', seniority=90, leadership_role='Operations head' where short_code='SM';
update team_members set full_name='Maya Chen', short_code='MC', email='maya@northwind.example', seniority=70, staff_role='Marketing manager' where short_code='TM';
update team_members set full_name='Ravi Patel', short_code='RP', role='intern', email='ravi@northwind.example', seniority=10, staff_role='Marketing intern' where short_code='TU';
update team_members set full_name='Lena Fischer', short_code='LF', role='assistant_manager', access='manager', email='lena@northwind.example', seniority=50, staff_role='Office manager' where short_code='TG';
insert into team_members (full_name, short_code, role, access, seniority, staff_role) values ('Daniel Ortiz','DO','executive','manager',40,'Sales executive');
update team_members set responsible_to_id=pg_temp.m('OF'), evaluator_id=pg_temp.m('OF') where short_code in ('MC','DO','LF');
update team_members set responsible_to_id=pg_temp.m('MC'), evaluator_id=pg_temp.m('MC') where short_code='RP';
insert into departments (name, color, sort_order, description) values ('Management','#344b68',1,'Leadership and planning'),('Marketing','#d99a35',2,'Brand, website and campaigns'),('Operations','#26966f',3,'Office, vendors and logistics'),('Sales','#4388d6',4,'Customers and reports');
update team_members t set department_id=(select id from departments where name = case short_code when 'AR' then 'Management' when 'OF' then 'Management' when 'LF' then 'Operations' when 'DO' then 'Sales' else 'Marketing' end),
  phone='+00 000 00'||(20+seniority), skills = case short_code when 'MC' then 'Brand, copywriting, analytics' when 'RP' then 'Photo editing, web pages' when 'LF' then 'Purchasing, events' when 'DO' then 'Negotiation, Excel' end;
alter table team_members enable trigger user;
select pg_temp.act('AR');
update companies set name='Northwind Trading', short_code='NWT', head_id=pg_temp.m('AR'), description='Trading and distribution' where is_default;
delete from companies where not is_default;
insert into companies (name, short_code, is_default, is_active, sort_order, color, head_id, head_role, description) values ('Contoso Services','CON',false,true,2,'#8a1c4a',pg_temp.m('OF'),'Chief Executive Officer','Back-office services');
delete from projects;
insert into projects (name, code, company_id, assigned_to_id, director_id, status, priority, start_date, end_date, budget, spent, client, color, description, sort_order)
select v.n, v.c, (select id from companies where short_code=v.co), pg_temp.m(v.l), pg_temp.m('AR'), v.s, v.p, today_pk()+v.a, today_pk()+v.b, v.bu, v.sp, v.cl, v.col, v.d, v.o from (values
 ('Website Relaunch','WEB-01','NWT','MC','active','high',-40,35,850000,410000,null,'#4388d6','New homepage, product pages and brand photos.',1),
 ('Annual Audit','AUD-01','CON','OF','active','critical',-25,20,300000,325000,'Fabrikam Auditors','#d9534f','Everything the auditors ask for, on time.',2),
 ('Onboarding Programme','HR-04','NWT','LF','planning','medium',5,70,150000,0,null,'#26966f','Welcome pack, laptops and induction sessions.',3)) v(n,c,co,l,s,p,a,b,bu,sp,cl,col,d,o);
insert into project_members select p.id, pg_temp.m(x) from projects p, unnest(case p.code when 'WEB-01' then array['MC','RP','DO'] when 'AUD-01' then array['OF','LF'] else array['LF','RP'] end) x;
insert into tasks (task_code, title, details, category_id, company_id, project_id, assigned_to_id, priority_id, status_id, raised_date, due_date, created_by)
select '', v.t, v.d, (select id from categories where name=v.c), coalesce(p.company_id,(select id from companies where is_default)), p.id, pg_temp.m(v.w), (select id from priorities where name=v.p), (select id from statuses where system_key=v.s), today_pk()-v.ra, today_pk()+v.du, pg_temp.m('AR')
from (values
 (1,'Redesign homepage','New homepage layout with the updated brand.','Branding & Marketing','WEB-01','MC','High','in_progress',25,10),
 (2,'Photograph new products','Forty product photos on a white background.','Branding & Marketing','WEB-01','RP','Medium','in_progress',12,2),
 (3,'Write product descriptions','Short and long text for each product.','Branding & Marketing','WEB-01','DO','Medium','not_started',10,-2),
 (4,'Collect invoices for the auditors','All invoices of the last quarter, in date order.','Finance & Bills','AUD-01','LF','High','in_progress',18,1),
 (5,'Reconcile bank statements','Match every payment to a voucher.','Finance & Bills','AUD-01','OF','High','pending',15,6),
 (6,'Prepare welcome pack','Handbook, badge and laptop list.','HR & Team','HR-04','LF','Low','not_started',4,20),
 (7,'Vendor contract review','Review the renewal terms with legal.','Admin & Ops',null,'OF','High','on_hold',30,-5),
 (8,'Update price list','Add the new shipping costs.','Sales & Reports',null,'RP','Medium','not_started',2,0)) v(o,t,d,c,pr,w,p,s,ra,du)
left join projects p on p.code=v.pr order by v.o;
insert into tasks (task_code, title, details, category_id, company_id, project_id, assigned_to_id, priority_id, status_id, raised_date, due_date, created_by)
select '', v.t, v.t, t.category_id, t.company_id, t.project_id, t.assigned_to_id, t.priority_id, (select id from statuses where system_key='not_started'), today_pk()-20, today_pk()-v.due, pg_temp.m('AR')
from (values ('Redesign homepage','Agree the site map',6),('Redesign homepage','Choose the photographer',9),('Collect invoices for the auditors','Book the audit dates',5),('Photograph new products','Prepare the photo corner',4)) v(like_t,t,due) join tasks t on t.title=v.like_t;
update tasks set status_id=(select id from statuses where system_key='completed') where title in ('Agree the site map','Choose the photographer','Book the audit dates','Prepare the photo corner');
insert into subtasks (task_id, title, assigned_to_id, sort_order, hours, mark, created_by) select t.id, v.t, pg_temp.m(v.w), v.o, v.h, v.k, pg_temp.m('MC') from tasks t, (values ('Wireframes','DO',1,6,85),('Copywriting','LF',2,4,null),('Build the pages','RP',3,0,null)) v(t,w,o,h,k) where t.title='Redesign homepage';
insert into task_extras (task_id, start_date, tags, progress, evaluation_mark) select id, today_pk()-20, array['brand','launch'], 45, null from tasks where title='Redesign homepage' on conflict (task_id) do update set start_date=excluded.start_date, tags=excluded.tags, progress=excluded.progress, evaluation_mark=excluded.evaluation_mark;
insert into task_files (task_id, name, path, size, mime, uploaded_by) select t.id, v.n, t.id||'/00000000-0000-0000-0000-000000000002/'||gen_random_uuid()||v.x, v.s, v.m, pg_temp.m(v.w) from tasks t, (values ('Homepage sketch.pdf','.pdf',1843200,'application/pdf','MC'),('Brand colours.png','.png',412000,'image/png','RP'),('Page list.xlsx','.xlsx',38400,'application/vnd.ms-excel','DO')) v(n,x,s,m,w) where t.title='Redesign homepage';
insert into time_entries (member_id, task_id, project_id, work_date, hours, notes) select pg_temp.m(v.w), t.id, t.project_id, today_pk()-v.d, v.h, v.n from (values
 ('MC','Redesign homepage',0,3.5,'Second layout'),('MC','Redesign homepage',1,5,'First layout'),('DO','Write product descriptions',1,4,'First ten products'),('RP','Photograph new products',2,6.5,'Studio day'),('LF','Collect invoices for the auditors',2,3,null),('OF','Reconcile bank statements',3,2.5,'October and November')) v(w,t,d,h,n) join tasks t on t.title=v.t;
insert into attendance (member_id, day, status, marked_by) select t.id, d::date, case when extract(isodow from d)=7 then 'off' when t.short_code='LF' and extract(day from d) in (8,9) then 'sick' when t.short_code='DO' and extract(isodow from d)=3 then 'wfh' when t.short_code='RP' and extract(day from d)=15 then 'half_day' when t.short_code='MC' and extract(day from d) in (17,18) then 'annual_leave' else 'present' end, pg_temp.m('AR')
 from team_members t, generate_series(date_trunc('month', today_pk()), today_pk()-1, interval '1 day') d;
insert into attendance (member_id, day, status, marked_by) select pg_temp.m(x), today_pk(), s, pg_temp.m('AR') from (values ('AR','present'),('MC','present'),('DO','wfh'),('LF','leave')) v(x,s);
-- people act for themselves from here
select pg_temp.act('MC');
insert into member_groups (owner_id, name, member_ids) values (pg_temp.m('AR'),'Website team',array[pg_temp.m('MC'),pg_temp.m('RP'),pg_temp.m('DO')]);
select start_evaluation(pg_temp.m('RP'),(select id from evaluation_templates limit 1),'Monthly',date_trunc('month',today_pk())::date,(date_trunc('month',today_pk())+interval '1 month -1 day')::date,40);
update evaluation_ratings set rating = case sort_order % 3 when 0 then 5 when 1 then 4 else 3 end;
update evaluation_ratings set comment='Photos were ready before the date' where sort_order=(select min(sort_order) from evaluation_ratings);
update evaluations set strengths='Careful, quick to learn.', improvement_areas='Ask earlier when something is unclear.', action_plan='Lead one small photo shoot in January.';
select submit_evaluation(id) from evaluations;
select pg_temp.act('AR');
select start_evaluation(pg_temp.m('MC'),(select id from evaluation_templates limit 1),'Quarterly',date_trunc('quarter',today_pk())::date,(date_trunc('quarter',today_pk())+interval '3 month -1 day')::date,40);
update evaluation_ratings r set rating = case when sort_order % 2 = 0 then 4 else 5 end from evaluations e where e.id=r.evaluation_id and e.employee_id=pg_temp.m('MC') and sort_order < 5;
update evaluations set strengths='Keeps the relaunch on schedule and the team informed.' where employee_id=pg_temp.m('MC');
insert into work_reports (title, report_type, period, project_id, summary, key_findings, recommendations, report_date, author_id, reviewer_id, status)
select v.t, v.ty, v.pe, (select id from projects where code=v.pr), v.s, v.k, v.r, today_pk()-v.d, pg_temp.m(v.a), pg_temp.m(v.rv), v.st from (values
 ('Website relaunch: week 51','weekly','Week 51','WEB-01','The new homepage layout is agreed and ten product texts are ready.','Photos are the slowest part.','Book one more studio day.',1,'MC','AR','submitted'),
 ('Sales in December','monthly','December','', 'Orders are up on November.','Two large customers moved to January.','Confirm stock for January.',2,'DO','OF','approved'),
 ('Audit risks','risk','Quarter 4','AUD-01','Two vouchers are still missing.','The bank letter takes ten days.','Ask the bank this week.',3,'LF','OF','reverted'),
 ('Office move plan','project','January','','First draft of the plan.',null,null,0,'AR',null,'draft')) v(t,ty,pe,pr,s,k,r,d,a,rv,st);
update work_reports set held_since=now()-interval '1 day', informed_ids=array[pg_temp.m('OF'),pg_temp.m('LF')] where status='submitted';
update work_reports set held_since=now()-interval '2 days' where status='reverted';
update task_extras set start_date=today_pk()-20, planned_finish=(select due_date from tasks where id=task_id), actual_start=today_pk()-18, estimated_hours=24, risk='medium', risk_note='The studio has only one free day.', done_when='The new homepage is live and approved.', depends_on=array(select id from tasks where title in ('Choose the photographer','Photograph new products')) where task_id=(select id from tasks where title='Redesign homepage');
insert into work_report_history (report_id, action, actor_id, to_id, note) select id, 'submitted', author_id, reviewer_id, 'Ready for your review' from work_reports where status='submitted';
insert into management_reviews (title, review_date, next_review_date, project_id, reviewer_id, status, score, objectives, findings, action_items) select v.t, today_pk()-v.d, today_pk()+v.n, (select id from projects where code=v.p), pg_temp.m('AR'), v.s, v.sc, v.o, v.f, v.a from (values
 ('Relaunch checkpoint',3,28,'WEB-01','completed',82,'Is the launch date safe?','Design is on time, photos are three days late.','Second studio day. Texts finished by the 5th.'),
 ('Audit readiness',1,14,'AUD-01','action_required',61,'Are the papers complete?','Two vouchers missing; budget passed by 25,000.','Bank letter this week. Approve the extra cost.')) v(t,d,n,p,s,sc,o,f,a);
insert into checklists (owner_id, title, kind, description, items, last_reset) values
 (pg_temp.m('AR'),'Morning start','daily','Ten minutes before the first call','[{"title":"Read the overdue list","done":true},{"title":"Answer voice messages","done":true},{"title":"Check who is on leave","done":false}]',today_pk()),
 (pg_temp.m('AR'),'Month end','monthly',null,'[{"title":"Approve written reports","done":false},{"title":"Mark missing attendance","done":true},{"title":"Start evaluations","done":false}]',today_pk());
insert into calendar_events (title, event_date, end_date, event_type, visibility, project_id, location, attendee_ids, created_by, description) values
 ('Relaunch review meeting',today_pk()+2,null,'meeting','selected',(select id from projects where code='WEB-01'),'Meeting room 2',array[pg_temp.m('MC'),pg_temp.m('DO')],pg_temp.m('AR'),'Bring the photo plan.'),
 ('Auditors on site',today_pk()+4,today_pk()+5,'review','team',(select id from projects where code='AUD-01'),'Head office',array[pg_temp.m('OF'),pg_temp.m('LF')],pg_temp.m('OF'),null);
insert into task_series (title, details, freq, every, days, start_date, assigned_to_id, category_id, priority_id, company_id, lead_days, is_active)
select v.t, v.d, v.f, v.e, v.dd, today_pk()+v.s, pg_temp.m(v.w), (select id from categories where name=v.c), (select id from priorities where name='Medium'), (select id from companies where is_default), v.l, v.a from (values
 ('Send weekly sales report','Compile and send the weekly report.','weekly',1,array[1],3,'DO','Sales & Reports',1,true),
 ('Pay office rent','Pay the rent and file the receipt.','monthly',1,array[]::int[],6,'LF','Finance & Bills',3,true),
 ('Check fire extinguishers','Walk both floors and sign the sheet.','monthly',3,array[]::int[],20,'LF','Admin & Ops',0,false)) v(t,d,f,e,dd,s,w,c,l,a);
select quarantine_task((select id from tasks where title='Vendor contract review'),'Legal is checking a dispute. Nobody should change this task until they answer.');
insert into voice_messages (sender_id, recipient_id, audio_path, seconds, note) select pg_temp.m(v.f), pg_temp.m(v.t), coalesce((select user_id from team_members where short_code=v.f)::text,'none')||'/'||v.p||'.webm', v.s, v.n from (values
 ('AR','MC','a1',21,'Homepage changes'),('AR','DO','a1',21,'Homepage changes'),('AR','RP','a1',21,'Homepage changes'),('OF','AR','b1',34,'Audit papers'),('AR',null,'c1',12,'Idea for the annual meeting')) v(f,t,p,s,n);
update voice_messages set heard_at=now()-interval '40 minutes' where audio_path like '%a1%' and recipient_id in (pg_temp.m('MC'),pg_temp.m('RP'));
update voice_messages set created_at=now()-interval '2 hours', transcript='Bank letter اس ہفتے چاہیے۔ Lena کل تک missing vouchers ڈھونڈ لیں، اور Daniel پیر تک auditors کے لیے room book کر دیں۔',
 roman='Bank letter is haftay chahiye. Lena kal tak missing vouchers dhoond lein, aur Daniel peer tak auditors ke liye room book kar dein.',
 english='We need the bank letter this week. Lena should find the missing vouchers by tomorrow, and Daniel should book a room for the auditors by Monday.',
 drafts=jsonb_build_array(
  jsonb_build_object('title',jsonb_build_object('mix','Missing vouchers ڈھونڈیں','roman','Missing vouchers dhoondein','english','Find the missing vouchers'),'details',jsonb_build_object('mix','','roman','','english',''),'assignee','Lena Fischer','due_date',today_pk()+1),
  jsonb_build_object('title',jsonb_build_object('mix','Auditors کے لیے room book کریں','roman','Auditors ke liye room book karein','english','Book a room for the auditors'),'details',jsonb_build_object('mix','','roman','','english',''),'assignee','Daniel Ortiz','due_date',today_pk()+2)),
 tasks=jsonb_build_array(jsonb_build_object('draft',0,'code',(select task_code from tasks where title='Collect invoices for the auditors'),'by',pg_temp.m('AR'),'at',now()))
 where audio_path like '%b1%';
insert into ai_usage (member_id, day, used, seconds, tokens) values (pg_temp.m('AR'),today_pk(),2,55,4200),(pg_temp.m('MC'),today_pk(),1,40,2900),(pg_temp.m('DO'),today_pk()-1,3,130,7800);
delete from notifications;
insert into notifications (member_id, kind, title, body, link, created_at, read_at, dedupe) values
 (pg_temp.m('AR'),'voice','New voice message','Audit papers','/voice',now()-interval '2 hours',null,'x1'),
 (pg_temp.m('AR'),'report','Report submitted','Website relaunch: week 51','/report-desk',now()-interval '5 hours',null,'x2'),
 (pg_temp.m('AR'),'reminder','Coming up: Relaunch review meeting','Meeting room 2','/calendar',now()-interval '1 day',null,'x3'),
 (pg_temp.m('AR'),'evaluation','Evaluation acknowledged','General Performance','/evaluations',now()-interval '2 days',now(),'x4');
insert into member_permissions (member_id, hidden_modules, can_delete, hidden_project_ids) values (pg_temp.m('RP'), array['reports','evaluations'], array[]::text[], array[(select id from projects where code='AUD-01')])
 on conflict (member_id) do update set hidden_modules=excluded.hidden_modules, hidden_project_ids=excluded.hidden_project_ids;
set local session_replication_role = replica;
delete from audit_log;
-- the planner shows only one's own work: Aisha needs some
update tasks set assigned_to_id=pg_temp.m('AR') where title in ('Update price list','Collect invoices for the auditors');
commit;

-- Voice: use of Google's limits. "now" is the moment of recording, so the minute counts are not empty.
truncate public.ai_calls, public.ai_limits;
insert into public.ai_limits values ('gemini-3.8-flash', 5, 250000, 20), ('gemini-3.5-flash-lite', 15, 250000, 500);
insert into public.ai_calls (at, model, tokens_in) values (now() + interval '10 minutes', 'gemini-3.8-flash', 1840);
insert into public.ai_calls (at, model, tokens_in) select now(), 'gemini-3.8-flash', 0 from generate_series(1, 5);
update public.ai_calls set at = greatest(at - interval '90 seconds', date_trunc('day', now() at time zone 'America/Los_Angeles') at time zone 'America/Los_Angeles') where tokens_in = 0;
