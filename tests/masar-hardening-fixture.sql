-- Disposable fixture representing the audited production-policy subset. No real data.
create role anon noinherit;
create role authenticated noinherit;
create schema auth;
create function auth.uid() returns uuid language sql stable as $$
 select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
grant usage on schema auth to anon,authenticated;
grant execute on function auth.uid() to anon,authenticated;
create table public.profiles(id uuid primary key, role text not null,is_active boolean not null);
create table public.teachers(id uuid primary key,user_id uuid not null);
create table public.students(id uuid primary key,section_id uuid not null);
create table public.teacher_assignments(id uuid primary key,teacher_id uuid not null,section_id uuid not null,status text not null,start_date date not null,end_date date);
create table public.timetable(id uuid primary key,assignment_id uuid not null,is_active boolean not null);
create table public.exams(id uuid primary key,assignment_id uuid not null,created_by uuid not null);
create table public.scores(id uuid primary key,exam_id uuid not null,student_id uuid not null,entered_by uuid not null,score integer not null);
create function public.is_admin() returns boolean language sql stable security definer set search_path to 'public' as $$
 select exists(select 1 from public.profiles where id=auth.uid() and role='admin' and is_active=true);
$$;
create function public.teacher_has_assignment(target_assignment uuid) returns boolean language sql stable security definer set search_path to 'public' as $$
 select exists(select 1 from public.teacher_assignments ta join public.teachers t on t.id=ta.teacher_id where ta.id=target_assignment and t.user_id=auth.uid() and ta.status='active' and ta.start_date<=current_date and (ta.end_date is null or ta.end_date>=current_date) and exists(select 1 from public.timetable tt where tt.assignment_id=ta.id and tt.is_active=true));
$$;
create function public.student_in_assignment(target_student uuid,target_assignment uuid) returns boolean language sql stable security definer set search_path to 'public' as $$
 select exists(select 1 from public.students s join public.teacher_assignments ta on ta.section_id=s.section_id where s.id=target_student and ta.id=target_assignment and public.teacher_has_assignment(ta.id));
$$;
alter table public.profiles enable row level security;
alter table public.teachers enable row level security;
alter table public.students enable row level security;
alter table public.teacher_assignments enable row level security;
alter table public.timetable enable row level security;
alter table public.exams enable row level security;
alter table public.scores enable row level security;
grant select,insert,update,delete on all tables in schema public to authenticated;
-- Teacher table policies not provided in production audit: model access to own teacher record.
create policy teachers_self on public.teachers for select to authenticated using (user_id=auth.uid() or public.is_admin());
create policy profiles_select_self_or_admin on public.profiles for select to authenticated using(id=auth.uid() or public.is_admin());
create policy students_admin_write on public.students for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy students_select on public.students for select to authenticated using(public.is_admin() or exists(select 1 from public.teacher_assignments ta join public.teachers t on t.id=ta.teacher_id where ta.section_id=students.section_id and t.user_id=auth.uid() and public.teacher_has_assignment(ta.id)));
create policy assignments_admin_write on public.teacher_assignments for all to authenticated using(public.is_admin()) with check(public.is_admin());
create policy assignments_select on public.teacher_assignments for select to authenticated using(public.is_admin() or exists(select 1 from public.teachers t where t.id=teacher_assignments.teacher_id and t.user_id=auth.uid()));
create policy timetable_select on public.timetable for select to authenticated using(public.is_admin() or public.teacher_has_assignment(assignment_id));
create policy exams_select on public.exams for select to authenticated using(public.is_admin() or public.teacher_has_assignment(assignment_id));
create policy exams_update on public.exams for update to authenticated using(public.is_admin() or public.teacher_has_assignment(assignment_id)) with check(public.is_admin() or public.teacher_has_assignment(assignment_id));
create policy exams_insert on public.exams for insert to authenticated with check(public.is_admin() or (public.teacher_has_assignment(assignment_id) and created_by=auth.uid()));
create policy exams_delete on public.exams for delete to authenticated using(public.is_admin() or public.teacher_has_assignment(assignment_id));
create policy scores_select on public.scores for select to authenticated using(public.is_admin() or exists(select 1 from public.exams e where e.id=scores.exam_id and public.teacher_has_assignment(e.assignment_id) and public.student_in_assignment(scores.student_id,e.assignment_id)));
create policy scores_insert on public.scores for insert to authenticated with check(public.is_admin() or (entered_by=auth.uid() and exists(select 1 from public.exams e where e.id=scores.exam_id and public.teacher_has_assignment(e.assignment_id) and public.student_in_assignment(scores.student_id,e.assignment_id))));
create policy scores_update on public.scores for update to authenticated using(public.is_admin() or exists(select 1 from public.exams e where e.id=scores.exam_id and public.teacher_has_assignment(e.assignment_id))) with check(public.is_admin() or exists(select 1 from public.exams e where e.id=scores.exam_id and public.teacher_has_assignment(e.assignment_id)));
create policy scores_delete on public.scores for delete to authenticated using(public.is_admin() or exists(select 1 from public.exams e where e.id=scores.exam_id and public.teacher_has_assignment(e.assignment_id)));
-- Stable synthetic data. Teacher 2 active, teacher 3 disabled, teacher 4 unrelated.
insert into profiles values
('00000000-0000-4000-8000-000000000001','admin',true),('00000000-0000-4000-8000-000000000002','teacher',true),('00000000-0000-4000-8000-000000000003','teacher',false),('00000000-0000-4000-8000-000000000004','teacher',true),('00000000-0000-4000-8000-000000000005','admin',false);
insert into teachers values
('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002'),('10000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000003'),('10000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000004');
insert into students values
('20000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001'),('20000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000002');
insert into teacher_assignments values
('40000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','active',current_date-1,null),
('40000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000003','30000000-0000-4000-8000-000000000001','active',current_date-1,null),
('40000000-0000-4000-8000-000000000004','10000000-0000-4000-8000-000000000004','30000000-0000-4000-8000-000000000002','active',current_date-1,null),
('40000000-0000-4000-8000-000000000005','10000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','active',current_date-10,current_date-1),
('40000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','active',current_date-1,null);
insert into timetable values
('50000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000002',true),('50000000-0000-4000-8000-000000000003','40000000-0000-4000-8000-000000000003',true),('50000000-0000-4000-8000-000000000004','40000000-0000-4000-8000-000000000004',true),('50000000-0000-4000-8000-000000000005','40000000-0000-4000-8000-000000000005',true),('50000000-0000-4000-8000-000000000006','40000000-0000-4000-8000-000000000006',false);
insert into exams values
('60000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002'),
('60000000-0000-4000-8000-000000000003','40000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000003'),
('60000000-0000-4000-8000-000000000004','40000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000004'),
('60000000-0000-4000-8000-000000000005','40000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002');
insert into scores values
('70000000-0000-4000-8000-000000000001','60000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',80),
('70000000-0000-4000-8000-000000000002','60000000-0000-4000-8000-000000000005','20000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002',82),
('70000000-0000-4000-8000-000000000003','60000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003',83),
('70000000-0000-4000-8000-000000000004','60000000-0000-4000-8000-000000000005','20000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',84);
