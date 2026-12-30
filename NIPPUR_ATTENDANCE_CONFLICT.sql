-- nippur_save_attendance: optional per-row "expected" = status the user saw ('' for no record).
-- If another device changed it meanwhile, the whole batch is rolled back. Rows without the key behave as before.
-- Applied to production on 2026-12-30 as migration nippur_attendance_conflict_check.
-- Rollback: re-create the function without the "expected" block. No data or schema change.
create or replace function public.nippur_save_attendance(p_rows jsonb)
returns setof public.nippur_attendance language plpgsql set search_path to '' as $function$
declare
  v_row jsonb; v_saved public.nippur_attendance%rowtype;
  v_student uuid; v_date date; v_period integer; v_status text; v_current text;
begin
  if auth.uid() is null or not coalesce(public.is_admin(),false) then raise exception 'Admin access required'; end if;
  if p_rows is null or jsonb_typeof(p_rows)<>'array' then raise exception 'Invalid attendance batch'; end if;
  if jsonb_array_length(p_rows) not between 1 and 500 then raise exception 'Invalid batch size'; end if;
  lock table public.nippur_attendance in share row exclusive mode;
  for v_row in select value from jsonb_array_elements(p_rows) loop
    v_student:=(v_row->>'student_id')::uuid; v_date:=(v_row->>'attendance_date')::date;
    v_period:=(v_row->>'period')::integer; v_status:=v_row->>'status';
    if v_student is null or v_date is null or v_period is null or v_period not between 0 and 12
       or v_status is null or v_status not in ('present','absent','excused','late')
    then raise exception 'Invalid attendance record'; end if;
    if v_row ? 'expected' then
      select status into v_current from public.nippur_attendance
        where student_id=v_student and attendance_date=v_date and period=v_period;
      if coalesce(v_current,'') is distinct from coalesce(v_row->>'expected','') and v_current is distinct from v_status
      then raise exception 'ATTENDANCE_CONFLICT'; end if;
    end if;
    update public.nippur_attendance set status=v_status, updated_at=now()
      where student_id=v_student and attendance_date=v_date and period=v_period returning * into v_saved;
    if not found then
      insert into public.nippur_attendance(student_id,attendance_date,period,status,created_by)
        values(v_student,v_date,v_period,v_status,auth.uid()) returning * into v_saved;
    end if;
    return next v_saved;
  end loop;
end $function$;
