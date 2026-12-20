-- Review and test on disposable database before changing ROLLBACK.
BEGIN;
CREATE FUNCTION public.nippur_insert_scores(p_exam uuid,p_rows jsonb)
RETURNS integer LANGUAGE plpgsql SECURITY INVOKER SET search_path='' AS $$
DECLARE v_max numeric; v_section uuid; v_row jsonb; v_student uuid; v_score numeric; v_count integer:=0; v_seen uuid[]:=ARRAY[]::uuid[];
BEGIN
 IF auth.uid() IS NULL OR NOT public.is_admin() THEN RAISE EXCEPTION 'Unauthorized'; END IF;
 IF jsonb_typeof(p_rows) IS DISTINCT FROM 'array' THEN RAISE EXCEPTION 'Invalid rows'; END IF;
 IF jsonb_array_length(p_rows) NOT BETWEEN 1 AND 500 THEN RAISE EXCEPTION 'Invalid batch size'; END IF;
 SELECT e.max_score,a.section_id INTO STRICT v_max,v_section FROM public.exams e JOIN public.teacher_assignments a ON a.id=e.assignment_id WHERE e.id=p_exam AND a.status='active' FOR SHARE OF e,a;
 FOR v_row IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
  v_student:=(v_row->>'studentId')::uuid;
  IF jsonb_typeof(v_row->'value') IS DISTINCT FROM 'number' THEN RAISE EXCEPTION 'Invalid score'; END IF;
  v_score:=(v_row->>'value')::numeric;
  IF v_student IS NULL OR v_student=ANY(v_seen) OR v_score<0 OR v_score>v_max THEN RAISE EXCEPTION 'Invalid student or score'; END IF;
  PERFORM 1 FROM public.students WHERE id=v_student AND section_id=v_section AND status='active' FOR SHARE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Student not in active exam section'; END IF;
  INSERT INTO public.scores(exam_id,student_id,score,entered_by) VALUES(p_exam,v_student,v_score,auth.uid());
  v_seen:=array_append(v_seen,v_student);v_count:=v_count+1;
 END LOOP;
 RETURN v_count;
END;$$;
REVOKE ALL ON FUNCTION public.nippur_insert_scores(uuid,jsonb) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.nippur_insert_scores(uuid,jsonb) TO authenticated;
ROLLBACK;
