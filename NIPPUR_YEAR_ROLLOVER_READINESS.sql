-- Read-only readiness audit; not a rollover operation.
BEGIN READ ONLY;
SELECT y.id,y.name,y.is_active,
 (SELECT count(*) FROM public.sections s WHERE s.academic_year_id=y.id AND s.is_active) AS active_sections,
 (SELECT count(*) FROM public.students st JOIN public.sections s ON s.id=st.section_id WHERE s.academic_year_id=y.id AND st.status='active') AS active_students,
 (SELECT count(*) FROM public.students st JOIN public.sections s ON s.id=st.section_id WHERE s.academic_year_id=y.id AND st.status<>'active') AS non_active_students
FROM public.academic_years y ORDER BY y.start_date,y.id;
SELECT y.name AS academic_year,g.name AS grade,s.name AS section,s.is_active,
 count(st.id) FILTER (WHERE st.status='active') AS active_students,
 count(st.id) FILTER (WHERE st.status<>'active') AS non_active_students
FROM public.sections s JOIN public.academic_years y ON y.id=s.academic_year_id
JOIN public.grades g ON g.id=s.grade_id LEFT JOIN public.students st ON st.section_id=s.id
GROUP BY y.id,y.name,g.id,g.name,g.level,s.id,s.name,s.is_active ORDER BY y.name,g.level,s.name;
ROLLBACK;
