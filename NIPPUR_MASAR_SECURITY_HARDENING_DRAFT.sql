-- Nippur / Masar production-schema hardening candidate.
-- DRAFT ONLY. Ends with ROLLBACK. Never apply to production until reviewed,
-- backed up, tested on a staging copy, and explicitly approved by the administrator.
-- Changes only function definitions, execute grants and named policies.
-- No table/row removal, no student data updates, no schema-wide grant changes.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';

-- Guard against applying to an unrelated schema or a missing/replaced policy.
do $guard$
begin
  if to_regprocedure('public.is_admin()') is null
     or to_regprocedure('public.teacher_has_assignment(uuid)') is null
     or to_regprocedure('public.student_in_assignment(uuid,uuid)') is null
  then raise exception 'Expected audited helper functions are missing'; end if;
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='scores' and policyname='scores_update' and cmd='UPDATE')
     or not exists(select 1 from pg_policies where schemaname='public' and tablename='scores' and policyname='scores_delete' and cmd='DELETE')
     or not exists(select 1 from pg_policies where schemaname='public' and tablename='teacher_assignments' and policyname='assignments_select' and cmd='SELECT')
  then raise exception 'Expected audited policies are missing'; end if;
end
$guard$;

-- Preserve the original administrator semantics and restrict name resolution.
alter function public.is_admin() set search_path to '';

-- Preserve the existing assignment/date/timetable checks and add active profile.
create or replace function public.teacher_has_assignment(target_assignment uuid)
returns boolean language sql stable security definer set search_path to ''
as $fn$
  select exists (
    select 1
    from public.teacher_assignments ta
    join public.teachers t on t.id = ta.teacher_id
    join public.profiles p on p.id = t.user_id
    where ta.id = target_assignment
      and t.user_id = auth.uid()
      and p.is_active = true
      and ta.status = 'active'
      and ta.start_date <= current_date
      and (ta.end_date is null or ta.end_date >= current_date)
      and exists (
        select 1 from public.timetable tt
        where tt.assignment_id = ta.id and tt.is_active = true
      )
  );
$fn$;
alter function public.student_in_assignment(uuid,uuid) set search_path to '';

-- Remove the implicit PUBLIC grant and anonymous role grants only on audited helpers.
revoke execute on function public.is_admin() from public, anon;
revoke execute on function public.teacher_has_assignment(uuid) from public, anon;
revoke execute on function public.student_in_assignment(uuid,uuid) from public, anon;
grant execute on function public.is_admin() to authenticated;
grant execute on function public.teacher_has_assignment(uuid) to authenticated;
grant execute on function public.student_in_assignment(uuid,uuid) to authenticated;

-- Preserve the ability of active teachers to read their own historical assignments.
alter policy assignments_select on public.teacher_assignments
using (
  public.is_admin() or exists (
    select 1 from public.teachers t
    join public.profiles p on p.id = t.user_id
    where t.id = teacher_assignments.teacher_id
      and t.user_id = auth.uid() and p.is_active = true
  )
);

-- Both the original score and resulting score must stay in the assigned class.
-- Administrator permission remains unchanged. Teachers can only manage scores
-- for exams within active assignments and students in that assignment's section.
alter policy scores_update on public.scores
using (
  public.is_admin() or exists (
    select 1 from public.exams e
    where e.id = scores.exam_id
      and public.teacher_has_assignment(e.assignment_id)
      and public.student_in_assignment(scores.student_id,e.assignment_id)
  )
)
with check (
  public.is_admin() or exists (
    select 1 from public.exams e
    where e.id = scores.exam_id
      and public.teacher_has_assignment(e.assignment_id)
      and public.student_in_assignment(scores.student_id,e.assignment_id)
  )
);
alter policy scores_delete on public.scores
using (
  public.is_admin() or exists (
    select 1 from public.exams e
    where e.id = scores.exam_id
      and public.teacher_has_assignment(e.assignment_id)
      and public.student_in_assignment(scores.student_id,e.assignment_id)
  )
);

-- Default deliberately does not persist changes.
rollback;
