-- Disposable database only.
create role anon; create role authenticated;
create schema auth;
create function auth.uid() returns uuid language sql as $$select '00000000-0000-0000-0000-000000000001'::uuid$$;
create function public.is_admin() returns boolean language sql as $$select true$$;
create table academic_years(id uuid primary key,name text unique,is_active boolean,start_date date,end_date date);
create table teachers(id uuid primary key);
create table subjects(id uuid primary key,is_active boolean);
create table sections(id uuid primary key,academic_year_id uuid references academic_years,is_active boolean);
create table teacher_assignments(id uuid primary key default gen_random_uuid(),teacher_id uuid references teachers,subject_id uuid references subjects,section_id uuid references sections,academic_year_id uuid references academic_years,start_date date,end_date date,status text);
create table assignment_timetable_rules(assignment_id uuid primary key references teacher_assignments,weekly_periods smallint check(weekly_periods between 1 and 12));
insert into academic_years values('00000000-0000-0000-0000-000000000010','2026-2027',true,'2026-09-01','2027-08-31');
insert into teachers values('00000000-0000-0000-0000-000000000020');
insert into subjects values('00000000-0000-0000-0000-000000000030',true);
insert into sections values('00000000-0000-0000-0000-000000000040','00000000-0000-0000-0000-000000000010',true);
