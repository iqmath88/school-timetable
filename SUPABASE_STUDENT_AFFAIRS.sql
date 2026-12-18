-- Nippur student affairs 1.1–1.3. Apply after SUPABASE_SETUP.sql in staging first.
begin;
create table if not exists public.nippur_students (
 school_id uuid not null references public.schools(id) on delete cascade,
 id uuid not null default gen_random_uuid(),
 student_code text not null check(length(trim(student_code)) between 1 and 80),
 full_name text not null check(length(trim(full_name)) between 1 and 200),
 section_id text not null check(length(trim(section_id)) between 1 and 120),
 active boolean not null default true,
 created_at timestamptz not null default now(),
 primary key(school_id,id), unique(school_id,student_code)
);
create table if not exists public.nippur_attendance (
 school_id uuid not null,
 student_id uuid not null,
 attendance_date date not null,
 period smallint not null default 0 check(period between 0 and 7),
 status text not null check(status in ('present','absent','excused')),
 note text not null default '' check(length(note)<=500),
 updated_at timestamptz not null default now(),
 primary key(school_id,student_id,attendance_date,period),
 foreign key(school_id,student_id) references public.nippur_students(school_id,id)
);
alter table public.nippur_students enable row level security;
alter table public.nippur_attendance enable row level security;
revoke all on public.nippur_students,public.nippur_attendance from public,anon,authenticated;
grant select,insert,update on public.nippur_students,public.nippur_attendance to authenticated;
drop policy if exists nippur_student_admin on public.nippur_students;
create policy nippur_student_admin on public.nippur_students for all to authenticated
using(exists(select 1 from public.school_members m where m.school_id=nippur_students.school_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')))
with check(exists(select 1 from public.school_members m where m.school_id=nippur_students.school_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')));
drop policy if exists nippur_attendance_admin on public.nippur_attendance;
create policy nippur_attendance_admin on public.nippur_attendance for all to authenticated
using(exists(select 1 from public.school_members m where m.school_id=nippur_attendance.school_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')))
with check(exists(select 1 from public.school_members m where m.school_id=nippur_attendance.school_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')));
create index if not exists nippur_students_section_idx on public.nippur_students(school_id,section_id);
create index if not exists nippur_attendance_date_idx on public.nippur_attendance(school_id,attendance_date);
commit;
