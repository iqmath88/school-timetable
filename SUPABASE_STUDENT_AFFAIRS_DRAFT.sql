-- DRAFT: requires existing schools and school_members. Test before production.
begin;
create table public.nippur_students (
 id uuid primary key default gen_random_uuid(),
 school_id uuid not null references public.schools(id),
 section_id text not null check(length(trim(section_id)) between 1 and 200),
 name text not null check(length(trim(name)) between 1 and 120),
 unique(school_id,id)
);
create table public.nippur_attendance (
 school_id uuid not null,
 student_id uuid not null,
 attendance_date date not null,
 period smallint not null default 0 check(period between 0 and 12),
 status text not null check(status in ('present','absent','excused')),
 updated_at timestamptz not null default now(),
 primary key(school_id,student_id,attendance_date,period),
 foreign key(school_id,student_id) references public.nippur_students(school_id,id)
);
alter table public.nippur_students enable row level security;
alter table public.nippur_attendance enable row level security;
revoke all on public.nippur_students,public.nippur_attendance from public,anon,authenticated;
grant select,insert,update on public.nippur_students,public.nippur_attendance to authenticated;
create policy nippur_students_admin on public.nippur_students for all to authenticated
 using (exists(select 1 from public.school_members m where m.school_id=nippur_students.school_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')))
 with check (exists(select 1 from public.school_members m where m.school_id=nippur_students.school_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')));
create policy nippur_attendance_admin on public.nippur_attendance for all to authenticated
 using (exists(select 1 from public.school_members m where m.school_id=nippur_attendance.school_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')))
 with check (exists(select 1 from public.school_members m where m.school_id=nippur_attendance.school_id and m.user_id=(select auth.uid()) and m.role in ('owner','admin')));
create index nippur_students_section_idx on public.nippur_students(school_id,section_id);
create index nippur_attendance_date_idx on public.nippur_attendance(school_id,attendance_date);
commit;
