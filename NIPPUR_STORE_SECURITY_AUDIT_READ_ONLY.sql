-- Nippur 0.9.47: READ-ONLY security inventory. Does not query student rows or change data.
-- Run only by the authorized database administrator. Review output privately.
begin transaction read only;
with expected(name) as (
  select unnest(array[
    'profiles','students','sections','academic_years','grades',
    'nippur_attendance','nippur_student_warnings','nippur_students',
    'schools','school_members','school_states','school_state_history',
    'exams','scores','teacher_assignments','timetable','nippur_teacher_duty'
  ]::text[])
)
select e.name as table_name, c.oid is not null as exists_in_public,
       c.relrowsecurity as rls_enabled, c.relforcerowsecurity as force_rls,
       case when c.oid is not null then has_table_privilege('anon',c.oid,'SELECT') end as anon_read,
       case when c.oid is not null then has_table_privilege('anon',c.oid,'INSERT,UPDATE,DELETE') end as anon_write,
       case when c.oid is not null then has_table_privilege('authenticated',c.oid,'SELECT') end as authenticated_read
from expected e left join pg_namespace n on n.nspname='public'
left join pg_class c on c.relnamespace=n.oid and c.relname=e.name and c.relkind in ('r','p')
order by e.name;
select tablename,policyname,permissive,roles,cmd,qual,with_check
from pg_policies where schemaname='public' and tablename in
('profiles','students','sections','academic_years','grades','nippur_attendance','nippur_student_warnings','nippur_students','schools','school_members','school_states','school_state_history','exams','scores','teacher_assignments','timetable','nippur_teacher_duty')
order by tablename,policyname;
select c.relname as view_name,c.reloptions as view_options,
       has_table_privilege('anon',c.oid,'SELECT') as anon_read,
       has_table_privilege('authenticated',c.oid,'SELECT') as authenticated_read
from pg_class c join pg_namespace n on n.oid=c.relnamespace
where n.nspname='public' and c.relkind in ('v','m') and c.relname like 'nippur_%'
order by c.relname;
select p.proname,pg_get_function_identity_arguments(p.oid) as arguments,
       p.prosecdef as security_definer,p.proconfig as function_settings,
       has_function_privilege('anon',p.oid,'EXECUTE') as anon_execute,
       has_function_privilege('authenticated',p.oid,'EXECUTE') as authenticated_execute
from pg_proc p join pg_namespace n on n.oid=p.pronamespace
where n.nspname='public' and (p.proname like 'nippur_%' or p.proname like '%masar%')
order by p.proname,arguments;
rollback;
