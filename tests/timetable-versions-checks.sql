-- Raises on the first wrong result. Run inside a transaction and roll back.
do $$
declare ali uuid:='00000000-0000-0000-0000-000000000031'; other uuid:='00000000-0000-0000-0000-000000000032';
  math uuid:='00000000-0000-0000-0000-000000000041'; chem uuid:='00000000-0000-0000-0000-000000000042';
  today date:=(now() at time zone 'Asia/Baghdad')::date; past date; older date; ahead date; got text;
begin
  past:=today-1-((extract(dow from today-1)::int)%7);          -- last Sunday before today
  older:=past-7; ahead:=past+14;                                -- an earlier Sunday and a later one
  insert into public.nippur_attendance(student_id,attendance_date,period,status) values(ali,older,2,'absent');
  -- The timetable changes today: chemistry takes mathematics' lesson.
  delete from public.timetable where assignment_id=math;
  insert into public.timetable(assignment_id,day_of_week,period_number) values(chem,1,2);
  select subject_snapshot into got from public.nippur_attendance where student_id=ali and attendance_date=older;
  assert got='رياضيات', 'stored record changed';
  insert into public.nippur_attendance(student_id,attendance_date,period,status) values(ali,past,2,'absent');
  select subject_snapshot into got from public.nippur_attendance where student_id=ali and attendance_date=past;
  assert got='رياضيات', 'late entry took the new timetable: '||coalesce(got,'null');
  insert into public.nippur_attendance(student_id,attendance_date,period,status) values(ali,ahead,2,'absent');
  select subject_snapshot into got from public.nippur_attendance where student_id=ali and attendance_date=ahead;
  assert got='كيمياء', 'new timetable not used after the change';
  -- Replacing the teacher on an assignment does not rewrite earlier days.
  update public.teacher_assignments set teacher_id='00000000-0000-0000-0000-000000000021' where id=chem;
  assert (select teacher_name from public.nippur_lessons_on('00000000-0000-0000-0000-00000000000a',ahead))='مدرس أول';
  assert (select teacher_name from public.nippur_lessons_on('00000000-0000-0000-0000-00000000000a',past))='مدرس أول';
  assert (select subject_name from public.nippur_lessons_on('00000000-0000-0000-0000-00000000000a',past))='رياضيات';
  assert (select count(*) from public.nippur_timetable_history where valid_from=valid_to)=0;
  assert (select count(*) from public.nippur_timetable_history where assignment_id=chem)=1, 'same-day versions were kept';
  -- A moved student gets the lessons of the section he was in that day.
  insert into public.nippur_student_history(student_id,old_section_id,new_section_id,old_status,new_status)
    values(other,'00000000-0000-0000-0000-00000000000b','00000000-0000-0000-0000-00000000000a','active','active');
  update public.students set section_id='00000000-0000-0000-0000-00000000000a' where id=other;
  insert into public.nippur_attendance(student_id,attendance_date,period,status) values(other,past,2,'absent');
  assert (select subject_snapshot from public.nippur_attendance where student_id=other)='فيزياء', 'current section used for a past day';
  -- Before the known start of the timetable nothing is guessed.
  insert into public.nippur_attendance(student_id,attendance_date,period,status) values(ali,today-150,2,'absent');
  assert (select subject_snapshot is null and snapshot_recorded_at is null from public.nippur_attendance where student_id=ali and attendance_date=today-150);
  begin
    insert into public.nippur_attendance(student_id,attendance_date,period,status) values(ali,past,6,'absent');
    raise exception 'a missing lesson was accepted';
  exception when raise_exception then
    if sqlerrm not like 'No unique lesson%' then raise; end if;
  end;
end $$;
