-- Administration mark register. Rollback: drop function public.nippur_save_marks(uuid,uuid,jsonb);
-- drop table public.nippur_marks_audit, public.nippur_marks, public.nippur_marks_settings; drop function public.nippur_teaches(uuid,uuid);
create table public.nippur_marks(
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.students(id) on delete restrict,
  subject_id uuid not null references public.subjects(id) on delete restrict,
  academic_year_id uuid not null references public.academic_years(id) on delete restrict,
  m11 smallint check(m11 between 0 and 100), m12 smallint check(m12 between 0 and 100),
  mid smallint check(mid between 0 and 100),
  m21 smallint check(m21 between 0 and 100), m22 smallint check(m22 between 0 and 100),
  final_exam smallint check(final_exam between 0 and 100),
  second_round smallint check(second_round between 0 and 100),
  third_round smallint check(third_round between 0 and 100),
  revision integer not null default 1,
  updated_by uuid, updated_at timestamptz not null default now(),
  unique(student_id,subject_id,academic_year_id));
create table public.nippur_marks_audit(
  id bigint generated always as identity primary key, marks_id uuid not null,
  changed_at timestamptz not null default now(), changed_by uuid, old_values jsonb, new_values jsonb not null);
create table public.nippur_marks_settings(
  id smallint primary key default 1 check(id=1),
  third_round boolean not null default false,
  individual_min smallint not null default 90 check(individual_min between 50 and 100),
  general_average smallint not null default 85 check(general_average between 50 and 100),
  general_min smallint not null default 75 check(general_min between 50 and 100),
  excluded_subjects uuid[] not null default '{}',
  updated_at timestamptz not null default now());
insert into public.nippur_marks_settings(id) values(1);

-- True when the caller is a teacher currently teaching this subject to this section.
create function public.nippur_teaches(p_section uuid,p_subject uuid) returns boolean
language sql stable security definer set search_path=public as $$
  select exists(select 1 from public.teacher_assignments ta
    where ta.section_id=p_section and ta.subject_id=p_subject and public.teacher_has_assignment(ta.id));
$$;

alter table public.nippur_marks enable row level security;
alter table public.nippur_marks_audit enable row level security;
alter table public.nippur_marks_settings enable row level security;
revoke all on public.nippur_marks, public.nippur_marks_audit, public.nippur_marks_settings from anon, authenticated;
grant select on public.nippur_marks, public.nippur_marks_audit, public.nippur_marks_settings to authenticated;
grant update on public.nippur_marks_settings to authenticated;
create policy nippur_marks_read on public.nippur_marks for select to authenticated using(
  public.is_admin() or exists(select 1 from public.students s where s.id=student_id and public.nippur_teaches(s.section_id,subject_id)));
create policy nippur_marks_audit_read on public.nippur_marks_audit for select to authenticated using(public.is_admin());
create policy nippur_marks_settings_read on public.nippur_marks_settings for select to authenticated using(true);
create policy nippur_marks_settings_write on public.nippur_marks_settings for update to authenticated using(public.is_admin()) with check(public.is_admin());

-- The only way marks are written: all rows of one section and subject, or none.
create function public.nippur_save_marks(p_section uuid,p_subject uuid,p_rows jsonb) returns jsonb
language plpgsql security definer set search_path=public as $$
declare v_year uuid; r jsonb; v_old public.nippur_marks; v_new public.nippur_marks; v_saved int:=0;
begin
  if not (public.is_admin() or public.nippur_teaches(p_section,p_subject)) then raise exception 'MARKS_FORBIDDEN'; end if;
  select academic_year_id into v_year from public.sections where id=p_section;
  if v_year is null or jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows)>200 then raise exception 'MARKS_INVALID'; end if;
  for r in select * from jsonb_array_elements(p_rows) loop
    if not exists(select 1 from public.students where id=(r->>'student_id')::uuid and section_id=p_section) then raise exception 'MARKS_FORBIDDEN'; end if;
    v_new:=jsonb_populate_record(null::public.nippur_marks,r);
    select * into v_old from public.nippur_marks where student_id=v_new.student_id and subject_id=p_subject and academic_year_id=v_year for update;
    if coalesce(v_old.revision,0) <> coalesce((r->>'revision')::int,0) then raise exception 'MARKS_CONFLICT'; end if;
    if v_old.id is null then
      insert into public.nippur_marks(student_id,subject_id,academic_year_id,m11,m12,mid,m21,m22,final_exam,second_round,third_round,updated_by)
      values(v_new.student_id,p_subject,v_year,v_new.m11,v_new.m12,v_new.mid,v_new.m21,v_new.m22,v_new.final_exam,v_new.second_round,v_new.third_round,auth.uid())
      returning * into v_new;
    else
      if (v_old.m11,v_old.m12,v_old.mid,v_old.m21,v_old.m22,v_old.final_exam,v_old.second_round,v_old.third_round)
         is not distinct from (v_new.m11,v_new.m12,v_new.mid,v_new.m21,v_new.m22,v_new.final_exam,v_new.second_round,v_new.third_round) then continue; end if;
      update public.nippur_marks set m11=v_new.m11,m12=v_new.m12,mid=v_new.mid,m21=v_new.m21,m22=v_new.m22,
        final_exam=v_new.final_exam,second_round=v_new.second_round,third_round=v_new.third_round,
        revision=v_old.revision+1,updated_by=auth.uid(),updated_at=now() where id=v_old.id returning * into v_new;
    end if;
    insert into public.nippur_marks_audit(marks_id,changed_by,old_values,new_values)
      values(v_new.id,auth.uid(),case when v_old.id is null then null else to_jsonb(v_old) end,to_jsonb(v_new));
    v_saved:=v_saved+1;
  end loop;
  return jsonb_build_object('saved',v_saved);
end $$;
revoke all on function public.nippur_save_marks(uuid,uuid,jsonb) from public, anon;
revoke all on function public.nippur_teaches(uuid,uuid) from public, anon;
grant execute on function public.nippur_save_marks(uuid,uuid,jsonb), public.nippur_teaches(uuid,uuid) to authenticated;
