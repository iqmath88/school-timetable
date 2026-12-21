begin;
do $$begin if exists(select 1 from auth.users) or exists(select 1 from public.n62_schools) then raise exception 'staging is not empty'; end if; end$$;
insert into auth.users(id,email,role,aud) values ('40000000-0000-4000-8000-000000000001','manager@example.invalid','authenticated','authenticated'),('40000000-0000-4000-8000-000000000002','deputy@example.invalid','authenticated','authenticated'),('40000000-0000-4000-8000-000000000003','teacher@example.invalid','authenticated','authenticated'),('40000000-0000-4000-8000-000000000004','other@example.invalid','authenticated','authenticated');
insert into public.n62_schools values('10000000-0000-4000-8000-000000000001','مدرسة اختبار أ'),('10000000-0000-4000-8000-000000000002','مدرسة اختبار ب');
insert into public.n62_members values('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001','manager',true),('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000002','deputy',true),('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000003','teacher',true),('10000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000004','manager',true);
insert into public.n62_sections values('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','أ'),('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','ب'),('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','أ');
insert into public.n62_students values('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','طالب وهمي أ'),('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','طالب وهمي ب'),('10000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','طالب وهمي مدرسة أخرى');
insert into public.n62_assignments values('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000001','رياضيات');

set role authenticated;
select set_config('request.jwt.claim.sub','40000000-0000-4000-8000-000000000003',false);
do $$begin
 if (select count(*) from public.n62_students)<>1 then raise exception 'teacher scope failed'; end if;
 begin perform public.n62_save_grade('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','رياضيات',88,0); raise exception 'wrong section accepted'; exception when insufficient_privilege then null; end;
 if public.n62_save_grade('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','رياضيات',0,0)<>1 then raise exception 'grade write failed'; end if;
 begin perform public.n62_save_grade('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','رياضيات',89,0); raise exception 'stale write accepted'; exception when serialization_failure then null; end;
 begin update public.n62_members set role='manager'; raise exception 'privilege escalation accepted'; exception when insufficient_privilege then null; end;
 if (select count(*) from public.n62_audit)<>0 then raise exception 'audit leaked'; end if;
end$$;
select set_config('request.jwt.claim.sub','40000000-0000-4000-8000-000000000002',false);
do $$begin
 if (select count(*) from public.n62_students)<>2 or (select count(*) from public.n62_grades)<>0 then raise exception 'deputy scope failed'; end if;
 if public.n62_save_attendance('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','2026-12-21','absent',0)<>1 then raise exception 'attendance failed'; end if;
end$$;
select set_config('request.jwt.claim.sub','40000000-0000-4000-8000-000000000001',false);
do $$begin
 if (select count(*) from public.n62_students)<>2 or (select count(*) from public.n62_audit)<>2 then raise exception 'manager scope or audit failed'; end if;
 perform public.n62_set_member('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000003','teacher',false);
end$$;
select set_config('request.jwt.claim.sub','40000000-0000-4000-8000-000000000003',false);
do $$begin if (select count(*) from public.n62_students)<>0 then raise exception 'revocation failed'; end if; end$$;
set role anon;
do $$begin begin perform count(*) from public.n62_students; raise exception 'anonymous read'; exception when insufficient_privilege then null; end;end$$;
reset role;

rollback;
select 'PASS: transactional RLS, role scope, grade conflicts, revocation, audit, anonymous denial' as result;