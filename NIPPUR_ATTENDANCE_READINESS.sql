-- Read-only production readiness check. No schema or data changes.
BEGIN TRANSACTION READ ONLY;
SELECT current_database() AS database_name, current_setting('server_version') AS postgres_version;
SELECT column_name,data_type,is_nullable FROM information_schema.columns WHERE table_schema='public' AND table_name='nippur_attendance' ORDER BY ordinal_position;
SELECT conname,pg_get_constraintdef(oid) AS definition FROM pg_constraint WHERE conrelid=to_regclass('public.nippur_attendance');
SELECT policyname,cmd,roles,qual,with_check FROM pg_policies WHERE schemaname='public' AND tablename='nippur_attendance';
SELECT count(*) AS total_records,count(*) FILTER(WHERE period=0) AS daily_records,count(*) FILTER(WHERE period>0) AS lesson_records FROM public.nippur_attendance;
SELECT day_of_week,periods_count,is_working_day FROM public.timetable_day_settings d JOIN public.academic_years y ON y.id=d.academic_year_id WHERE y.name='2026-2027' ORDER BY day_of_week;
SELECT count(*) AS active_timetable_rows FROM public.timetable t JOIN public.teacher_assignments a ON a.id=t.assignment_id JOIN public.academic_years y ON y.id=a.academic_year_id WHERE y.name='2026-2027' AND t.is_active;
SELECT count(*) AS conflicting_section_slots FROM (SELECT a.section_id,t.day_of_week,t.period_number FROM public.timetable t JOIN public.teacher_assignments a ON a.id=t.assignment_id JOIN public.academic_years y ON y.id=a.academic_year_id WHERE y.name='2026-2027' AND t.is_active GROUP BY 1,2,3 HAVING count(*)>1) q;
ROLLBACK;
