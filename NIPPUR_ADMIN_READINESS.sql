-- Read-only diagnostic; run as authorized database administrator.
BEGIN TRANSACTION READ ONLY;
SELECT jsonb_build_object(
 'students',(SELECT count(*) FROM public.students),
 'active_students',(SELECT count(*) FROM public.students WHERE status='active'),
 'attendance_records',(SELECT count(*) FROM public.nippur_attendance),
 'teachers',(SELECT count(*) FROM public.teachers),
 'exams',(SELECT count(*) FROM public.exams),
 'scores',(SELECT count(*) FROM public.scores),
 'scores_above_maximum',(SELECT count(*) FROM public.scores s JOIN public.exams e ON e.id=s.exam_id WHERE s.score>e.max_score),
 'active_admins',(SELECT count(*) FROM public.profiles WHERE role='admin' AND is_active),
 'active_slots',(SELECT count(*) FROM public.timetable WHERE is_active),
 'public_tables_without_rls',(SELECT coalesce(jsonb_agg(c.relname ORDER BY c.relname),'[]'::jsonb) FROM pg_catalog.pg_class c JOIN pg_catalog.pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relkind IN ('r','p') AND NOT c.relrowsecurity),
 'teacher_duty_table_exists',to_regclass('public.nippur_teacher_duty') IS NOT NULL
) AS administration_readiness;
ROLLBACK;
