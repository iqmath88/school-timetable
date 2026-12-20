-- Run after hardening is committed ONLY in the disposable PostgreSQL fixture.
do $test$
begin
 if (select count(*) from public.students)<>2 or (select count(*) from public.scores)<>4 then raise exception 'audited migration modified student/score rows';end if;
 if has_function_privilege('anon','public.is_admin()','EXECUTE') or has_function_privilege('anon','public.teacher_has_assignment(uuid)','EXECUTE') or has_function_privilege('anon','public.student_in_assignment(uuid,uuid)','EXECUTE') then raise exception 'anonymous helper grant remains';end if;
 if not has_function_privilege('authenticated','public.is_admin()','EXECUTE') or not has_function_privilege('authenticated','public.teacher_has_assignment(uuid)','EXECUTE') or not has_function_privilege('authenticated','public.student_in_assignment(uuid,uuid)','EXECUTE') then raise exception 'authenticated helper grant removed';end if;
end
$test$;
set role anon;
do $$begin
 begin perform public.is_admin();raise exception 'anonymous helper unexpectedly callable';exception when insufficient_privilege then null;end;
end$$;
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',false);
do $$declare n integer;begin
 if not public.teacher_has_assignment('40000000-0000-4000-8000-000000000002') then raise exception 'active teacher denied';end if;
 if public.teacher_has_assignment('40000000-0000-4000-8000-000000000004') or public.teacher_has_assignment('40000000-0000-4000-8000-000000000005') or public.teacher_has_assignment('40000000-0000-4000-8000-000000000006') then raise exception 'unrelated, expired or unscheduled assignment allowed';end if;
 if (select count(*) from public.students)<>1 or (select count(*) from public.scores)<>2 then raise exception 'teacher read scope incorrect: students %, scores %, teacher assignments %, profile %, teacher %, exams %, belongs %',(select count(*) from public.students),(select count(*) from public.scores),(select count(*) from public.teacher_assignments),(select count(*) from public.profiles),(select count(*) from public.teachers),(select count(*) from public.exams),public.student_in_assignment('20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002');end if;
 if (select count(*) from public.teacher_assignments)<>3 then raise exception 'historical own assignments must remain visible';end if;
 update public.scores set score=81 where id='70000000-0000-4000-8000-000000000001';get diagnostics n=row_count;if n<>1 then raise exception 'valid score update denied';end if;
 begin
 update public.scores set student_id='20000000-0000-4000-8000-000000000002' where id='70000000-0000-4000-8000-000000000001';
 raise exception 'student reassignment across section permitted';
 exception when insufficient_privilege then null;end;
 begin
 update public.scores set exam_id='60000000-0000-4000-8000-000000000004' where id='70000000-0000-4000-8000-000000000001';
 raise exception 'score reassignment to other teacher permitted';
 exception when insufficient_privilege then null;end;
 update public.scores set score=0 where id='70000000-0000-4000-8000-000000000003';get diagnostics n=row_count;if n<>0 then raise exception 'cross teacher update';end if;
 delete from public.scores where id='70000000-0000-4000-8000-000000000003';get diagnostics n=row_count;if n<>0 then raise exception 'cross teacher delete';end if;
 update public.scores set score=0 where id='70000000-0000-4000-8000-000000000002';get diagnostics n=row_count;if n<>0 then raise exception 'out-of-section existing score update';end if;
 delete from public.scores where id='70000000-0000-4000-8000-000000000002';get diagnostics n=row_count;if n<>0 then raise exception 'out-of-section existing score delete';end if;
 delete from public.scores where id='70000000-0000-4000-8000-000000000004';get diagnostics n=row_count;if n<>1 then raise exception 'own score delete denied';end if;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',false);
do $$declare n integer;begin
 if public.teacher_has_assignment('40000000-0000-4000-8000-000000000003') then raise exception 'inactive teacher still authorized';end if;
 if (select count(*) from public.students)<>0 or (select count(*) from public.scores)<>0 or (select count(*) from public.exams)<>0 or (select count(*) from public.teacher_assignments)<>0 or (select count(*) from public.timetable)<>0 then raise exception 'inactive teacher read retained';end if;
 update public.scores set score=0;get diagnostics n=row_count;if n<>0 then raise exception 'inactive teacher update';end if;
 begin insert into public.exams values('60000000-0000-4000-8000-000000000009','40000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000003');raise exception 'inactive teacher insert';exception when insufficient_privilege then null;end;
end$$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',false);
do $$begin if public.is_admin() or (select count(*) from public.students)<>0 then raise exception 'inactive administrator authorized';end if;end$$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',false);
do $$declare n integer;begin
 if not public.is_admin() or (select count(*) from public.students)<>2 or (select count(*) from public.scores)<>3 then raise exception 'administrator read changed';end if;
 update public.scores set score=90 where id='70000000-0000-4000-8000-000000000003';get diagnostics n=row_count;if n<>1 then raise exception 'admin score update denied';end if;
end$$;
reset role;
select 'Production-policy subset fixture: active/inactive roles, score boundaries and function grants passed' as result;
