-- ONLY run in nippur-staging (jkjhsfycvbudzyniyhuu), never in the school project.
-- Create the four accounts in Auth first; use strong unique passwords, no real addresses.
-- This inserts synthetic records only and stops if any unexpected data or accounts exist.
do $$
declare v_manager uuid; v_deputy uuid; v_teacher uuid; v_other uuid;
begin
 if (select count(*) from auth.users) <> 4 then raise exception 'Expected four test accounts only'; end if;
 select id into strict v_manager from auth.users where email='nippur-manager@example.com' and email_confirmed_at is not null;
 select id into strict v_deputy from auth.users where email='nippur-deputy@example.com' and email_confirmed_at is not null;
 select id into strict v_teacher from auth.users where email='nippur-teacher@example.com' and email_confirmed_at is not null;
 select id into strict v_other from auth.users where email='nippur-other@example.com' and email_confirmed_at is not null;
 if exists(select 1 from public.n62_schools) or exists(select 1 from public.n62_members) or exists(select 1 from public.n62_students) or exists(select 1 from public.n62_sections) or exists(select 1 from public.n62_assignments) or exists(select 1 from public.n62_grades) or exists(select 1 from public.n62_attendance) or exists(select 1 from public.n62_audit) then raise exception 'Expected empty synthetic database'; end if;
insert into public.n62_schools values('10000000-0000-4000-8000-000000000001','مدرسة اختبار أ'),('10000000-0000-4000-8000-000000000002','مدرسة اختبار ب');
insert into public.n62_members values('10000000-0000-4000-8000-000000000001',v_manager,'manager',true),('10000000-0000-4000-8000-000000000001',v_deputy,'deputy',true),('10000000-0000-4000-8000-000000000001',v_teacher,'teacher',true),('10000000-0000-4000-8000-000000000002',v_other,'manager',true);
insert into public.n62_sections values('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','أ'),('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','ب'),('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000001','أ');
insert into public.n62_students values('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','طالب وهمي أ'),('10000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','طالب وهمي ب'),('10000000-0000-4000-8000-000000000002','30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','طالب وهمي مدرسة أخرى');
insert into public.n62_assignments values('10000000-0000-4000-8000-000000000001',v_teacher,'20000000-0000-4000-8000-000000000001','رياضيات');

end $$;
