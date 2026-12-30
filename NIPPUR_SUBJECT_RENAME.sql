-- A renamed subject must reach the dated timetable used by lesson absences. Earlier periods keep the old name.
-- Rollback: drop trigger nippur_subject_renamed on public.subjects; drop function public.nippur_subject_renamed();
create function public.nippur_subject_renamed() returns trigger language plpgsql security definer set search_path='' as $$
declare a record;
begin
  for a in select id from public.teacher_assignments where subject_id=new.id loop
    perform public.nippur_sync_timetable_history(a.id);
  end loop;
  return null;
end $$;
revoke all on function public.nippur_subject_renamed() from public, anon, authenticated;
create trigger nippur_subject_renamed after update of name on public.subjects
  for each row when (old.name is distinct from new.name) execute function public.nippur_subject_renamed();
