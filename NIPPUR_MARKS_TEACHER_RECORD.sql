-- The teacher's own record: the parts of each month's mark, and a teacher's chosen columns.
-- Rollback: restore nippur_save_marks from NIPPUR_MARKS_THIRD_MONTH.sql; drop table public.nippur_record_layouts;
--   drop function public.nippur_set_record_layout(uuid,uuid,text,jsonb), public.nippur_month_mark(jsonb,boolean,text,jsonb), public.nippur_fixed_record(uuid);
--   alter table public.nippur_marks drop column detail;
alter table public.nippur_marks add column detail jsonb not null default '{}'::jsonb check(jsonb_typeof(detail)='object' and pg_column_size(detail)<=4000);

create table public.nippur_record_layouts(
  section_id uuid not null references public.sections(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  method text not null check(method in ('sum','mean')),
  parts jsonb not null check(jsonb_typeof(parts)='array' and jsonb_array_length(parts) between 1 and 8),
  updated_by uuid, updated_at timestamptz not null default now(),
  primary key(section_id,subject_id));
alter table public.nippur_record_layouts enable row level security;
revoke all on public.nippur_record_layouts from public, anon, authenticated;
grant select on public.nippur_record_layouts to authenticated;
create policy nippur_record_layouts_read on public.nippur_record_layouts for select to authenticated using(
  public.is_admin() or public.nippur_teaches(section_id,subject_id));

create function public.nippur_fixed_record(p_subject uuid) returns boolean language sql stable set search_path=public as $$
  select coalesce(translate(name,'أإآة','اااه') ~ '(رياضيات|كيمياء|فيزياء|اجتماعيات|جرائم|احياء)',false) from public.subjects where id=p_subject
$$;

-- The month mark made by its parts; null with decided=false leaves the stored mark alone.
create function public.nippur_month_mark(p jsonb,p_fixed boolean,p_method text,p_parts jsonb,out decided boolean,out mark int)
language plpgsql immutable set search_path=public as $$
declare k text; v jsonb; part jsonb; total numeric:=0; n int:=0; daily numeric;
begin
  decided:=false;
  if p is null or jsonb_typeof(p)<>'object' then raise exception 'MARKS_INVALID'; end if;
  for k,v in select * from jsonb_each(p) loop
    if k !~ '^(d1|d2|exam|p[1-8])$' or jsonb_typeof(v)<>'number' or (v::text) !~ '^\d{1,3}$' or (v::text)::int>100 then raise exception 'MARKS_INVALID'; end if;
  end loop;
  if p_fixed then
    decided:=true;
    if not p ? 'exam' then return; end if;
    select floor(avg((value)::text::int)+0.5) into daily from jsonb_each(p) where key in ('d1','d2');
    mark:=case when daily is null then (p->>'exam')::int else floor((daily+(p->>'exam')::int)/2+0.5) end;
    return;
  end if;
  if p_parts is null then return; end if;
  for part in select * from jsonb_array_elements(p_parts) loop
    if not p ? (part->>'id') or (p->>(part->>'id'))::int > (part->>'max')::int then return; end if;
    total:=total+(p->>(part->>'id'))::int; n:=n+1;
  end loop;
  if n=0 then return; end if;
  decided:=true;
  mark:=case when p_method='mean' then floor(total/n+0.5) else least(100,total) end;
end $$;
revoke all on function public.nippur_fixed_record(uuid), public.nippur_month_mark(jsonb,boolean,text,jsonb) from public, anon;

create function public.nippur_set_record_layout(p_section uuid,p_subject uuid,p_method text,p_parts jsonb) returns void
language plpgsql security definer set search_path=public as $$
declare part jsonb; total int:=0; ids text[]:='{}';
begin
  if not (public.is_admin() or public.nippur_teaches(p_section,p_subject)) then raise exception 'MARKS_FORBIDDEN'; end if;
  if public.nippur_fixed_record(p_subject) then raise exception 'MARKS_INVALID'; end if;
  if p_parts is null or jsonb_typeof(p_parts)<>'array' or jsonb_array_length(p_parts)=0 then
    delete from public.nippur_record_layouts where section_id=p_section and subject_id=p_subject; return;
  end if;
  if p_method not in ('sum','mean') or jsonb_array_length(p_parts)>8 then raise exception 'MARKS_INVALID'; end if;
  for part in select * from jsonb_array_elements(p_parts) loop
    if coalesce(part->>'id','') !~ '^p[1-8]$' or (part->>'id')=any(ids) or length(coalesce(part->>'label','')) not between 1 and 30
       or coalesce(part->>'max','') !~ '^\d{1,3}$' or (part->>'max')::int not between 1 and 100
       or (p_method='mean' and (part->>'max')::int<>100) then raise exception 'MARKS_INVALID'; end if;
    ids:=ids||(part->>'id'); total:=total+(part->>'max')::int;
  end loop;
  if p_method='sum' and total<>100 then raise exception 'MARKS_INVALID'; end if;
  insert into public.nippur_record_layouts(section_id,subject_id,method,parts,updated_by) values(p_section,p_subject,p_method,p_parts,auth.uid())
  on conflict(section_id,subject_id) do update set method=excluded.method,parts=excluded.parts,updated_by=excluded.updated_by,updated_at=now();
end $$;
revoke all on function public.nippur_set_record_layout(uuid,uuid,text,jsonb) from public, anon;
grant execute on function public.nippur_set_record_layout(uuid,uuid,text,jsonb) to authenticated;

-- A column the caller did not send keeps its value, so an older page cannot erase the new ones.
create or replace function public.nippur_save_marks(p_section uuid,p_subject uuid,p_rows jsonb) returns jsonb
language plpgsql security definer set search_path=public as $$
declare v_year uuid; r jsonb; v_old public.nippur_marks; v_new public.nippur_marks; v_saved int:=0;
  v_fixed boolean; v_method text; v_parts jsonb; v_month text; v_part jsonb; v_calc record;
begin
  if not (public.is_admin() or public.nippur_teaches(p_section,p_subject)) then raise exception 'MARKS_FORBIDDEN'; end if;
  select academic_year_id into v_year from public.sections where id=p_section;
  if v_year is null or jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows)>200 then raise exception 'MARKS_INVALID'; end if;
  v_fixed:=public.nippur_fixed_record(p_subject);
  select method,parts into v_method,v_parts from public.nippur_record_layouts where section_id=p_section and subject_id=p_subject;
  for r in select * from jsonb_array_elements(p_rows) loop
    if not exists(select 1 from public.students where id=(r->>'student_id')::uuid and section_id=p_section) then raise exception 'MARKS_FORBIDDEN'; end if;
    v_new:=jsonb_populate_record(null::public.nippur_marks,r);
    select * into v_old from public.nippur_marks where student_id=v_new.student_id and subject_id=p_subject and academic_year_id=v_year for update;
    if coalesce(v_old.revision,0) <> coalesce((r->>'revision')::int,0) then raise exception 'MARKS_CONFLICT'; end if;
    if not r ? 'm13' then v_new.m13:=v_old.m13; end if;
    if not r ? 'm23' then v_new.m23:=v_old.m23; end if;
    if not r ? 'decision' then v_new.decision:=v_old.decision; end if;
    -- The teacher's record decides its months, whichever screen is saving.
    if not r ? 'detail' then v_new.detail:=v_old.detail; end if;
    v_new.detail:=coalesce(v_new.detail,'{}'::jsonb);
    if jsonb_typeof(v_new.detail)<>'object' then raise exception 'MARKS_INVALID'; end if;
    for v_month,v_part in select * from jsonb_each(v_new.detail) loop
      if v_month='note' then
        if jsonb_typeof(v_part)<>'string' or length(v_part#>>'{}')>200 then raise exception 'MARKS_INVALID'; end if;
        continue;
      end if;
      if v_month !~ '^m[12][123]$' then raise exception 'MARKS_INVALID'; end if;
      v_calc:=public.nippur_month_mark(v_part,v_fixed,v_method,v_parts);
      if v_calc.decided then v_new:=jsonb_populate_record(v_new,jsonb_build_object(v_month,v_calc.mark)); end if;
    end loop;
    if v_new.decision is distinct from v_old.decision and not public.is_admin() then raise exception 'MARKS_FORBIDDEN'; end if;
    if v_old.id is null then
      insert into public.nippur_marks(student_id,subject_id,academic_year_id,m11,m12,m13,mid,m21,m22,m23,final_exam,second_round,third_round,decision,detail,updated_by)
      values(v_new.student_id,p_subject,v_year,v_new.m11,v_new.m12,v_new.m13,v_new.mid,v_new.m21,v_new.m22,v_new.m23,v_new.final_exam,v_new.second_round,v_new.third_round,v_new.decision,v_new.detail,auth.uid())
      returning * into v_new;
    else
      if (v_old.m11,v_old.m12,v_old.m13,v_old.mid,v_old.m21,v_old.m22,v_old.m23,v_old.final_exam,v_old.second_round,v_old.third_round,v_old.decision,v_old.detail)
         is not distinct from (v_new.m11,v_new.m12,v_new.m13,v_new.mid,v_new.m21,v_new.m22,v_new.m23,v_new.final_exam,v_new.second_round,v_new.third_round,v_new.decision,v_new.detail) then continue; end if;
      update public.nippur_marks set m11=v_new.m11,m12=v_new.m12,m13=v_new.m13,mid=v_new.mid,m21=v_new.m21,m22=v_new.m22,m23=v_new.m23,
        final_exam=v_new.final_exam,second_round=v_new.second_round,third_round=v_new.third_round,decision=v_new.decision,detail=v_new.detail,
        revision=v_old.revision+1,updated_by=auth.uid(),updated_at=now() where id=v_old.id returning * into v_new;
    end if;
    insert into public.nippur_marks_audit(marks_id,changed_by,old_values,new_values)
      values(v_new.id,auth.uid(),case when v_old.id is null then null else to_jsonb(v_old) end,to_jsonb(v_new));
    v_saved:=v_saved+1;
  end loop;
  return jsonb_build_object('saved',v_saved);
end $$;

