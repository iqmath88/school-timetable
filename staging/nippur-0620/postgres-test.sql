-- Disposable PostgreSQL integration, JWT subject shim only (real Auth test separate).
\set ON_ERROR_STOP on
create role anon nologin;
create role authenticated nologin;
create schema auth;
create table auth.users(id uuid primary key);
create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid$$;
grant usage on schema auth to authenticated,anon;
grant execute on function auth.uid() to authenticated,anon;
\ir 001_security.sql
\set manager '40000000-0000-4000-8000-000000000001'
\set deputy '40000000-0000-4000-8000-000000000002'
\set teacher '40000000-0000-4000-8000-000000000003'
\set other '40000000-0000-4000-8000-000000000004'
insert into auth.users values(:'manager'),(:'deputy'),(:'teacher'),(:'other');
\ir fixtures.sql
set role authenticated;
select set_config('request.jwt.claim.sub',:'teacher',false);
do $$begin
 if (select count(*) from public.n62_students)<>1 then raise exception 'teacher scope failed'; end if;
 begin perform public.n62_save_grade('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','رياضيات',88,0); raise exception 'wrong section accepted'; exception when insufficient_privilege then null; end;
 if public.n62_save_grade('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','رياضيات',0,0)<>1 then raise exception 'grade write failed'; end if;
 begin perform public.n62_save_grade('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','رياضيات',89,0); raise exception 'stale write accepted'; exception when serialization_failure then null; end;
 begin update public.n62_members set role='manager'; raise exception 'privilege escalation accepted'; exception when insufficient_privilege then null; end;
 if (select count(*) from public.n62_audit)<>0 then raise exception 'audit leaked'; end if;
end$$;
select set_config('request.jwt.claim.sub',:'deputy',false);
do $$begin
 if (select count(*) from public.n62_students)<>2 or (select count(*) from public.n62_grades)<>0 then raise exception 'deputy scope failed'; end if;
 if public.n62_save_attendance('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','2026-12-21','absent',0)<>1 then raise exception 'attendance failed'; end if;
end$$;
select set_config('request.jwt.claim.sub',:'manager',false);
do $$begin
 if (select count(*) from public.n62_students)<>2 or (select count(*) from public.n62_audit)<>2 then raise exception 'manager scope or audit failed'; end if;
 perform public.n62_set_member('10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000003','teacher',false);
end$$;
select set_config('request.jwt.claim.sub',:'teacher',false);
do $$begin if (select count(*) from public.n62_students)<>0 then raise exception 'revocation failed'; end if; end$$;
set role anon;
do $$begin begin perform count(*) from public.n62_students; raise exception 'anonymous read'; exception when insufficient_privilege then null; end;end$$;
reset role;
\echo PASS PostgreSQL RLS, mutation guards, audit, revocation, anonymous denial
