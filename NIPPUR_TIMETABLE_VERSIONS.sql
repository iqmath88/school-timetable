-- NIPPUR: keep timetable versions so a lesson absence gets the lesson of ITS date, even if entered late.
-- Applied to production on 2026-12-30 as migration nippur_timetable_versions with since='2026-11-26'.
-- Absences before that date are stored without a subject instead of a guessed one.
-- Rollback: drop triggers nippur_timetable_history_sync and nippur_timetable_history_assignment and
-- restore the previous nippur_capture_lesson_snapshot(). Attendance rows are not touched either way.
-- A timetable change takes effect from the Baghdad day on which it is saved.
create table public.nippur_timetable_history(
  id bigint generated always as identity primary key,
  assignment_id uuid not null, timetable_id uuid not null, section_id uuid not null,
  day_of_week int not null, period_number int not null,
  subject_name text not null, teacher_name text not null, section_name text not null,
  valid_from date not null, valid_to date check (valid_to is null or valid_to > valid_from));
create index on public.nippur_timetable_history(section_id,day_of_week,period_number,valid_from);
create index on public.nippur_timetable_history(assignment_id) where valid_to is null;
create table public.nippur_timetable_history_start(only_row boolean primary key default true check(only_row), since date not null);
alter table public.nippur_timetable_history enable row level security;
alter table public.nippur_timetable_history_start enable row level security;
revoke all on public.nippur_timetable_history, public.nippur_timetable_history_start from anon, authenticated;
grant select on public.nippur_timetable_history, public.nippur_timetable_history_start to authenticated;
create policy admin_read on public.nippur_timetable_history for select to authenticated using (public.is_admin());
create policy admin_read on public.nippur_timetable_history_start for select to authenticated using (public.is_admin());

create view public.nippur_timetable_current with (security_invoker=true) as
  select a.id assignment_id, tt.id timetable_id, a.section_id, tt.day_of_week, tt.period_number,
         sub.name subject_name, t.full_name teacher_name, g.name||' - '||s.name section_name, a.start_date
  from public.timetable tt
  join public.teacher_assignments a on a.id=tt.assignment_id and a.status='active'
  join public.subjects sub on sub.id=a.subject_id
  join public.teachers t on t.id=a.teacher_id
  join public.sections s on s.id=a.section_id
  join public.grades g on g.id=s.grade_id
  where tt.is_active;
revoke all on public.nippur_timetable_current from anon, authenticated;

create function public.nippur_sync_timetable_history(p_assignment uuid) returns void
language plpgsql security definer set search_path='' as $$
declare v_today date := (now() at time zone 'Asia/Baghdad')::date;
begin
  -- Versions opened today and already replaced never covered a day, so they are removed.
  delete from public.nippur_timetable_history h where h.assignment_id=p_assignment and h.valid_to is null and h.valid_from>=v_today
    and not exists(select 1 from public.nippur_timetable_current c where (c.timetable_id,c.section_id,c.day_of_week,c.period_number,c.subject_name,c.teacher_name)
      =(h.timetable_id,h.section_id,h.day_of_week,h.period_number,h.subject_name,h.teacher_name));
  update public.nippur_timetable_history h set valid_to=v_today where h.assignment_id=p_assignment and h.valid_to is null and h.valid_from<v_today
    and not exists(select 1 from public.nippur_timetable_current c where (c.timetable_id,c.section_id,c.day_of_week,c.period_number,c.subject_name,c.teacher_name)
      =(h.timetable_id,h.section_id,h.day_of_week,h.period_number,h.subject_name,h.teacher_name));
  insert into public.nippur_timetable_history(assignment_id,timetable_id,section_id,day_of_week,period_number,subject_name,teacher_name,section_name,valid_from)
    select c.assignment_id,c.timetable_id,c.section_id,c.day_of_week,c.period_number,c.subject_name,c.teacher_name,c.section_name,greatest(v_today,c.start_date)
    from public.nippur_timetable_current c where c.assignment_id=p_assignment
    and not exists(select 1 from public.nippur_timetable_history h where h.assignment_id=p_assignment and h.valid_to is null
      and (h.timetable_id,h.section_id,h.day_of_week,h.period_number,h.subject_name,h.teacher_name)
        =(c.timetable_id,c.section_id,c.day_of_week,c.period_number,c.subject_name,c.teacher_name));
end $$;

create function public.nippur_timetable_changed() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='timetable' then
    if tg_op<>'INSERT' then perform public.nippur_sync_timetable_history(old.assignment_id); end if;
    if tg_op<>'DELETE' then perform public.nippur_sync_timetable_history(new.assignment_id); end if;
  else
    perform public.nippur_sync_timetable_history(new.id);
  end if;
  return null;
end $$;
revoke all on function public.nippur_sync_timetable_history(uuid), public.nippur_timetable_changed() from public, anon, authenticated;

insert into public.nippur_timetable_history_start(since) values (:'since');
insert into public.nippur_timetable_history(assignment_id,timetable_id,section_id,day_of_week,period_number,subject_name,teacher_name,section_name,valid_from)
  select assignment_id,timetable_id,section_id,day_of_week,period_number,subject_name,teacher_name,section_name,greatest(:'since'::date,start_date)
  from public.nippur_timetable_current;
create trigger nippur_timetable_history_sync after insert or update or delete on public.timetable
  for each row execute function public.nippur_timetable_changed();
create trigger nippur_timetable_history_assignment after update of teacher_id,subject_id,section_id,status on public.teacher_assignments
  for each row execute function public.nippur_timetable_changed();

-- The section a student belonged to on a date (null when not active then).
create function public.nippur_section_on(p_student uuid, p_date date) returns uuid language sql stable set search_path='' as $$
  select case when coalesce(h.old_status,s.status)='active' then case when h.id is null then s.section_id else h.old_section_id end end
  from public.students s left join lateral (select * from public.nippur_student_history x
    where x.student_id=s.id and (x.changed_at at time zone 'Asia/Baghdad')::date>p_date order by x.changed_at,x.id limit 1) h on true
  where s.id=p_student $$;

-- What the entry screen shows before saving: the same source the trigger uses.
create function public.nippur_lessons_on(p_section uuid, p_date date)
returns table(period_number int, subject_name text, teacher_name text) language sql stable set search_path='' as $$
  select h.period_number,h.subject_name,h.teacher_name from public.nippur_timetable_history h
  where h.section_id=p_section and h.day_of_week=extract(dow from p_date)::int+1
    and p_date>=h.valid_from and (h.valid_to is null or p_date<h.valid_to) order by h.period_number $$;
revoke all on function public.nippur_section_on(uuid,date), public.nippur_lessons_on(uuid,date) from public, anon;
grant execute on function public.nippur_section_on(uuid,date), public.nippur_lessons_on(uuid,date) to authenticated;

create or replace function public.nippur_capture_lesson_snapshot() returns trigger language plpgsql set search_path='' as $$
declare v_section uuid; v_count int; v_slot record;
begin
  if new.period=0 then return new; end if;
  if new.attendance_date<(select since from public.nippur_timetable_history_start) then return new; end if;
  v_section:=public.nippur_section_on(new.student_id,new.attendance_date);
  select count(*) into v_count from public.nippur_lessons_on(v_section,new.attendance_date) l where l.period_number=new.period;
  if v_count<>1 then raise exception 'No unique lesson found for student, date and period'; end if;
  select * into strict v_slot from public.nippur_timetable_history h
    where h.section_id=v_section and h.day_of_week=extract(dow from new.attendance_date)::int+1 and h.period_number=new.period
      and new.attendance_date>=h.valid_from and (h.valid_to is null or new.attendance_date<h.valid_to);
  new.subject_snapshot:=v_slot.subject_name; new.teacher_snapshot:=v_slot.teacher_name; new.section_snapshot:=v_slot.section_name;
  new.timetable_reference:=v_slot.timetable_id::text; new.snapshot_recorded_at:=now();
  return new;
end $$;
