-- DRAFT ONLY. Do not deploy to production before restore and staging tests.
begin;
create function public.nippur_import_assignments_draft(p_rows jsonb, p_expected jsonb)
returns jsonb language plpgsql security invoker set search_path = '' as $$
declare
 y public.academic_years%rowtype;
 r record;
 aid uuid;
 actual jsonb;
 inserted uuid[] := array[]::uuid[];
begin
 if auth.uid() is null or public.is_admin() is distinct from true then raise exception 'Admin required'; end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_typeof(p_expected) is distinct from 'array' then raise exception 'Invalid payload'; end if;
 if jsonb_array_length(p_rows) not between 1 and 500 then raise exception 'Invalid batch size'; end if;
 lock table public.academic_years, public.sections, public.teachers, public.subjects in share mode;
 lock table public.teacher_assignments, public.assignment_timetable_rules in share row exclusive mode;
 select * into strict y from public.academic_years where name='2026-2027' and is_active;
 select coalesce(jsonb_agg(to_jsonb(q) order by q.id),'[]'::jsonb) into actual
 from (select a.id,a.teacher_id,a.subject_id,a.section_id,a.status,a.start_date,a.end_date,w.weekly_periods
 from public.teacher_assignments a left join public.assignment_timetable_rules w on w.assignment_id=a.id
 where a.academic_year_id=y.id) q;
 if actual is distinct from p_expected then raise exception 'Cloud baseline changed'; end if;
 for r in select * from jsonb_to_recordset(p_rows) as x(teacher_id uuid,subject_id uuid,section_id uuid,weekly_periods integer,start_date date)
 loop
 if r.teacher_id is null or r.subject_id is null or r.section_id is null or r.weekly_periods is null or r.weekly_periods not between 1 and 12 or r.start_date is null or r.start_date not between y.start_date and y.end_date then raise exception 'Invalid assignment'; end if;
 if not exists(select 1 from public.sections where id=r.section_id and academic_year_id=y.id and is_active) or not exists(select 1 from public.subjects where id=r.subject_id and is_active) or not exists(select 1 from public.teachers where id=r.teacher_id) then raise exception 'Invalid reference'; end if;
 if exists(select 1 from public.teacher_assignments where academic_year_id=y.id and teacher_id=r.teacher_id and subject_id=r.subject_id and section_id=r.section_id) then raise exception 'Duplicate assignment'; end if;
 insert into public.teacher_assignments(teacher_id,subject_id,section_id,academic_year_id,start_date,status) values(r.teacher_id,r.subject_id,r.section_id,y.id,r.start_date,'active') returning id into aid;
 insert into public.assignment_timetable_rules(assignment_id,weekly_periods) values(aid,r.weekly_periods);
 inserted:=array_append(inserted,aid);
 end loop;
 return jsonb_build_object('inserted_ids',to_jsonb(inserted),'count',cardinality(inserted));
end;
$$;
revoke all on function public.nippur_import_assignments_draft(jsonb,jsonb) from public,anon,authenticated;
-- Deliberately no GRANT. No client invocation. Assignment-only, not timetable.
rollback;
