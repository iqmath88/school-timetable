-- How each student studies: regular, external (انتساب) or dropped (منقطع). Every existing student is regular.
-- Access follows the students table: teachers read their sections, only the administration writes.
alter table public.students add column if not exists study_type text not null default 'regular'
  constraint students_study_type_check check (study_type in ('regular','external','dropped'));
-- Rollback: alter table public.students drop column study_type;
