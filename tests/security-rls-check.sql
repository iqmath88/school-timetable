-- Runs on disposable fixture after repository SQL only.
insert into public.schools(id,name,created_by) values
('10000000-0000-4000-8000-000000000001','Synthetic A','00000000-0000-4000-8000-000000000001'),
('10000000-0000-4000-8000-000000000002','Synthetic B','00000000-0000-4000-8000-000000000002');
insert into public.school_members(school_id,user_id,role) values
('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000001','admin'),
('10000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000002','admin'),
('10000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000003','teacher');
insert into public.nippur_students(id,school_id,section_id,name) values
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','synthetic','Student A'),
('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','synthetic','Student B');
insert into public.nippur_attendance(school_id,student_id,attendance_date,period,status) values
('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','2026-12-20',0,'absent'),
('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','2026-12-20',0,'absent');
set role anon;
do $$begin
 begin perform count(*) from public.nippur_students; raise exception 'anon read unexpectedly permitted'; exception when insufficient_privilege then null; end;
 begin perform count(*) from public.nippur_attendance; raise exception 'anon attendance unexpectedly permitted'; exception when insufficient_privilege then null; end;
end$$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$declare n int;begin
 if (select count(*) from public.nippur_students)<>1 or (select count(*) from public.nippur_attendance)<>1 then raise exception 'admin scope wrong';end if;
 if exists(select 1 from public.nippur_students where school_id='10000000-0000-4000-8000-000000000002') then raise exception 'cross-school read';end if;
 update public.nippur_students set name='Modified' where school_id='10000000-0000-4000-8000-000000000002';get diagnostics n=row_count;if n<>0 then raise exception 'cross-school update';end if;
 begin insert into public.nippur_students(school_id,section_id,name) values('10000000-0000-4000-8000-000000000002','synthetic','Invalid');raise exception 'cross-school insert';exception when insufficient_privilege then null;end;
 begin insert into public.nippur_attendance(school_id,student_id,attendance_date,period,status) values('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','2026-12-21',0,'absent');raise exception 'cross-school student link';exception when foreign_key_violation then null;end;
 update public.nippur_students set name='Own update' where school_id='10000000-0000-4000-8000-000000000001';get diagnostics n=row_count;if n<>1 then raise exception 'own update blocked';end if;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$begin if (select count(*) from public.nippur_students)<>1 or exists(select 1 from public.nippur_students where school_id='10000000-0000-4000-8000-000000000001') then raise exception 'school B scope wrong';end if;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
do $$declare n int;begin
 if (select count(*) from public.nippur_students)<>0 or (select count(*) from public.nippur_attendance)<>0 then raise exception 'teacher read leaked';end if;
 update public.nippur_students set name='Teacher edit';get diagnostics n=row_count;if n<>0 then raise exception 'teacher update';end if;
 begin insert into public.nippur_students(school_id,section_id,name) values('10000000-0000-4000-8000-000000000001','synthetic','Invalid');raise exception 'teacher insert';exception when insufficient_privilege then null;end;
end$$;
reset role;
select 'RLS synthetic school isolation passed' as result;
