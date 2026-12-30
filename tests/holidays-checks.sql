\set ON_ERROR_STOP on
create schema if not exists auth;
create or replace function auth.uid() returns uuid language sql as $$select '00000000-0000-4000-8000-000000000001'::uuid$$;
do $$begin create role anon; exception when duplicate_object then null; end$$;
do $$begin create role authenticated; exception when duplicate_object then null; end$$;
create function public.is_admin() returns boolean language sql as 'select current_setting(''test.admin'',true) is distinct from ''no''';
create table public.nippur_attendance(student_id uuid, attendance_date date, period int, status text, unique(student_id,attendance_date,period));
grant select,insert,update on public.nippur_attendance to authenticated;
grant usage on schema auth to authenticated;
insert into public.nippur_attendance values('00000000-0000-4000-8000-00000000000a','2027-01-06',0,'absent');
\i NIPPUR_HOLIDAYS.sql
set role authenticated;
insert into public.nippur_holidays(day,name) values('2027-01-06','test');
do $$begin
  begin insert into public.nippur_attendance values('00000000-0000-4000-8000-00000000000b','2027-01-06',0,'absent'); raise exception 'holiday insert accepted';
  exception when others then if sqlerrm<>'HOLIDAY_DATE' then raise; end if; end;
  update public.nippur_attendance set status='excused' where attendance_date='2027-01-06';
  insert into public.nippur_attendance values('00000000-0000-4000-8000-00000000000b','2027-01-07',0,'absent');
  perform set_config('test.admin','no',false);
  if exists(select 1 from public.nippur_holidays) then raise exception 'non-admin can read'; end if;
  begin insert into public.nippur_holidays(day,name) values('2027-01-10','x'); raise exception 'non-admin insert accepted';
  exception when insufficient_privilege then null; end;
end$$;
select case when has_table_privilege('anon','public.nippur_holidays','select') then 'FAIL anon' else 'holiday checks passed' end;
