-- Fictitious copy of the production structure, for a local or staging database only.
create table public.grades(id uuid primary key default gen_random_uuid(), name text not null);
create table public.sections(id uuid primary key default gen_random_uuid(), grade_id uuid not null references public.grades, name text not null);
create table public.subjects(id uuid primary key default gen_random_uuid(), name text not null);
create table public.teachers(id uuid primary key default gen_random_uuid(), full_name text not null);
create table public.students(id uuid primary key default gen_random_uuid(), section_id uuid references public.sections, status text not null default 'active');
create table public.nippur_student_history(id uuid primary key default gen_random_uuid(), student_id uuid not null, old_section_id uuid, new_section_id uuid, old_status text, new_status text, changed_at timestamptz not null default now());
create table public.teacher_assignments(id uuid primary key default gen_random_uuid(), teacher_id uuid not null, subject_id uuid not null, section_id uuid not null, start_date date not null, end_date date, status text not null default 'active');
create table public.timetable(id uuid primary key default gen_random_uuid(), assignment_id uuid not null references public.teacher_assignments on delete cascade, day_of_week int not null, period_number int not null, is_active boolean not null default true, is_locked boolean not null default false, unique(assignment_id,day_of_week,period_number));
create table public.nippur_attendance(id uuid primary key default gen_random_uuid(), student_id uuid not null, attendance_date date not null, period smallint not null, status text not null, period_estimated boolean not null default false,
  subject_snapshot text, teacher_snapshot text, section_snapshot text, timetable_reference text, snapshot_recorded_at timestamptz, unique(student_id,attendance_date,period));
do $$ declare t text; begin foreach t in array array['grades','sections','subjects','teachers','students','nippur_student_history','teacher_assignments','timetable','nippur_attendance'] loop
  execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from anon, authenticated', t); end loop; end $$;
create function public.nippur_capture_lesson_snapshot() returns trigger language plpgsql as $$ begin return new; end $$;
create trigger nippur_capture_lesson_snapshot before insert on public.nippur_attendance for each row when (new.period>0 and not new.period_estimated) execute function public.nippur_capture_lesson_snapshot();
