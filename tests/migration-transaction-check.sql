do $$
declare
 p jsonb := '[{"teacher_id":"00000000-0000-0000-0000-000000000020","subject_id":"00000000-0000-0000-0000-000000000030","section_id":"00000000-0000-0000-0000-000000000040","weekly_periods":5,"start_date":"2026-09-01"}]';
 result jsonb;
 rejected boolean;
begin
 if has_function_privilege('authenticated','public.nippur_import_assignments_draft(jsonb,jsonb)','EXECUTE') then raise exception 'Unexpected grant'; end if;
 rejected:=false;
 begin
 perform public.nippur_import_assignments_draft(p||p,'[]');
 exception when others then
 if sqlerrm <> 'Duplicate assignment' then raise; end if;
 rejected:=true;
 end;
 if not rejected or exists(select 1 from teacher_assignments) or exists(select 1 from assignment_timetable_rules) then raise exception 'Atomic rollback failed'; end if;
 result:=public.nippur_import_assignments_draft(p,'[]');
 if (result->>'count')::integer<>1 or (select count(*) from teacher_assignments)<>1 or (select count(*) from assignment_timetable_rules where weekly_periods=5)<>1 then raise exception 'Insert failed'; end if;
 rejected:=false;
 begin
 perform public.nippur_import_assignments_draft(p,'[]');
 exception when others then
 if sqlerrm <> 'Cloud baseline changed' then raise; end if;
 rejected:=true;
 end;
 if not rejected or (select count(*) from teacher_assignments)<>1 then raise exception 'Stale baseline not rejected'; end if;
end $$;
