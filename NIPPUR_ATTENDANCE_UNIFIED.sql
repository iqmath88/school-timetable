-- 1. Audit trail of every attendance insert and change: who, when, old and new values.
-- 2. nippur_save_register: a whole register in one transaction, with conflicts reported per record.
-- 3. A lesson with an unknown number (slots 9-12, unconfirmed) is stored without subject or teacher.
-- No existing attendance row is changed. Rollback: drop trigger nippur_attendance_audit_trail,
-- function nippur_save_register, and restore nippur_capture_lesson_snapshot without its second line.
create table public.nippur_attendance_audit(
  id bigint generated always as identity primary key, attendance_id uuid not null, student_id uuid not null,
  action text not null, old_row jsonb, new_row jsonb not null,
  actor uuid default auth.uid(), changed_at timestamptz not null default now(), reason text);
create index on public.nippur_attendance_audit(attendance_id, id);
alter table public.nippur_attendance_audit enable row level security;
create policy attendance_audit_admin_read on public.nippur_attendance_audit for select to authenticated using (public.is_admin());
revoke all on public.nippur_attendance_audit from anon, authenticated;
grant select on public.nippur_attendance_audit to authenticated;

create function public.nippur_audit_attendance() returns trigger language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and (old.student_id,old.attendance_date,old.period,old.status,old.note,old.period_estimated)
     is not distinct from (new.student_id,new.attendance_date,new.period,new.status,new.note,new.period_estimated)
  then return null; end if;
  insert into public.nippur_attendance_audit(attendance_id,student_id,action,old_row,new_row,reason)
    values(new.id,new.student_id,lower(tg_op),case when tg_op='UPDATE' then to_jsonb(old) end,to_jsonb(new),
           nullif(current_setting('nippur.reason',true),''));
  return null;
end $$;
revoke all on function public.nippur_audit_attendance() from public, anon, authenticated;
create trigger nippur_attendance_audit_trail after insert or update on public.nippur_attendance
  for each row execute function public.nippur_audit_attendance();

create function public.nippur_save_register(p_rows jsonb, p_reason text default null)
returns jsonb language plpgsql set search_path to '' as $$
declare r record; v_cur public.nippur_attendance%rowtype; v_saved int := 0; v_same int := 0; v_conflicts jsonb;
  v_today date := (now() at time zone 'Asia/Baghdad')::date;
begin
  if auth.uid() is null or not coalesce(public.is_admin(),false) then raise exception 'Admin access required'; end if;
  if p_rows is null or jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows) not between 1 and 5000 then raise exception 'Invalid batch size'; end if;
  lock table public.nippur_attendance in share row exclusive mode;
  drop table if exists pg_temp.register_rows;
  create temporary table register_rows on commit drop as
    select (x->>'student_id')::uuid student_id, (x->>'attendance_date')::date attendance_date, (x->>'period')::int as period,
           x->>'status' status, x->>'expected' expected, x ? 'expected' checked,
           nullif(left(btrim(x->>'note'),300),'') note, (x->>'period_estimated')::boolean estimated
    from jsonb_array_elements(p_rows) x;
  if exists(select 1 from pg_temp.register_rows where student_id is null or attendance_date is null or period is null
      or period not between 0 and 12 or status is null or status not in ('present','absent','excused','late'))
    then raise exception 'Invalid attendance record'; end if;
  if exists(select 1 from pg_temp.register_rows group by student_id,attendance_date,period having count(*)>1)
    then raise exception 'Duplicate attendance record'; end if;
  if exists(select 1 from pg_temp.register_rows where attendance_date>v_today) then raise exception 'FUTURE_DATE'; end if;

  select coalesce(jsonb_agg(jsonb_build_object('student_id',n.student_id,'attendance_date',n.attendance_date,'period',n.period,'current',coalesce(a.status,''))),'[]'::jsonb)
    into v_conflicts from pg_temp.register_rows n
    left join public.nippur_attendance a on (a.student_id,a.attendance_date,a.period)=(n.student_id,n.attendance_date,n.period)
    where n.checked and coalesce(a.status,'') is distinct from coalesce(n.expected,'') and a.status is distinct from n.status;
  if jsonb_array_length(v_conflicts)>0 then return jsonb_build_object('saved',0,'unchanged',0,'conflicts',v_conflicts); end if;

  perform set_config('nippur.reason',coalesce(left(p_reason,300),'دفتر الغياب'),true);
  for r in select * from pg_temp.register_rows loop
    select * into v_cur from public.nippur_attendance a where (a.student_id,a.attendance_date,a.period)=(r.student_id,r.attendance_date,r.period);
    if found then
      -- A repeated request after a lost answer changes nothing.
      if v_cur.status=r.status then v_same:=v_same+1; continue; end if;
      update public.nippur_attendance set status=r.status, updated_at=now(),
        note=case when r.note is null then note else concat_ws(' | ',nullif(note,''),r.note) end where id=v_cur.id;
    else
      insert into public.nippur_attendance(student_id,attendance_date,period,status,note,period_estimated,created_by)
        values(r.student_id,r.attendance_date,r.period,r.status,r.note,coalesce(r.estimated,false),auth.uid());
    end if;
    v_saved:=v_saved+1;
  end loop;
  return jsonb_build_object('saved',v_saved,'unchanged',v_same,'conflicts','[]'::jsonb);
end $$;
revoke all on function public.nippur_save_register(jsonb,text) from public, anon;
grant execute on function public.nippur_save_register(jsonb,text) to authenticated;

create or replace function public.nippur_capture_lesson_snapshot() returns trigger language plpgsql set search_path to '' as $$
declare v_section uuid; v_count int; v_slot record;
begin
  if new.period=0 then return new; end if;
  if new.period>=9 and new.period_estimated then return new; end if;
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
