-- A disabled account (profiles.is_active = false) must not reach students through its teaching assignments.
-- Rollback: run this function again without the last "and exists" condition.
create or replace function public.teacher_has_assignment(target_assignment uuid) returns boolean
language sql stable security definer set search_path to 'public' as $function$
  select exists (
    select 1 from public.teacher_assignments ta
    join public.teachers t on t.id = ta.teacher_id
    where ta.id = target_assignment and t.user_id = auth.uid() and ta.status = 'active'
      and ta.start_date <= current_date and (ta.end_date is null or ta.end_date >= current_date)
      and exists (select 1 from public.timetable tt where tt.assignment_id = ta.id and tt.is_active = true)
      and exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_active)
  );
$function$;
