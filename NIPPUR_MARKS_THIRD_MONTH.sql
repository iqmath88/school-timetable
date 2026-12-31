-- Third month per teacher, decision marks by the administration, and the school logo.
-- Rollback: drop table public.nippur_term_rules, public.nippur_identity; drop function public.nippur_set_term_rule(uuid,uuid,int,text);
--   restore nippur_save_marks from NIPPUR_MARKS.sql, then drop columns m13, m23, decision.
alter table public.nippur_marks
  add column m13 smallint check(m13 between 0 and 100),
  add column m23 smallint check(m23 between 0 and 100),
  add column decision smallint check(decision between 0 and 100);

-- A row means this subject has a third month in this section and term; no row means two months.
create table public.nippur_term_rules(
  section_id uuid not null references public.sections(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  term smallint not null check(term in (1,2)),
  method text not null check(method in ('all3','best2')),
  updated_by uuid, updated_at timestamptz not null default now(),
  primary key(section_id,subject_id,term));
alter table public.nippur_term_rules enable row level security;
revoke all on public.nippur_term_rules from public, anon, authenticated;
grant select on public.nippur_term_rules to authenticated;
create policy nippur_term_rules_read on public.nippur_term_rules for select to authenticated using(
  public.is_admin() or public.nippur_teaches(section_id,subject_id));

create function public.nippur_set_term_rule(p_section uuid,p_subject uuid,p_term int,p_method text) returns void
language plpgsql security definer set search_path=public as $$
begin
  if not (public.is_admin() or public.nippur_teaches(p_section,p_subject)) then raise exception 'MARKS_FORBIDDEN'; end if;
  if p_term not in (1,2) or p_method not in ('two','all3','best2') then raise exception 'MARKS_INVALID'; end if;
  if p_method='two' then
    delete from public.nippur_term_rules where section_id=p_section and subject_id=p_subject and term=p_term;
  else
    insert into public.nippur_term_rules(section_id,subject_id,term,method,updated_by) values(p_section,p_subject,p_term,p_method,auth.uid())
    on conflict(section_id,subject_id,term) do update set method=excluded.method,updated_by=excluded.updated_by,updated_at=now();
  end if;
end $$;
revoke all on function public.nippur_set_term_rule(uuid,uuid,int,text) from public, anon;
grant execute on function public.nippur_set_term_rule(uuid,uuid,int,text) to authenticated;

-- A column the caller did not send keeps its value, so an older page cannot erase the new ones.
create or replace function public.nippur_save_marks(p_section uuid,p_subject uuid,p_rows jsonb) returns jsonb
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
    if not r ? 'm13' then v_new.m13:=v_old.m13; end if;
    if not r ? 'm23' then v_new.m23:=v_old.m23; end if;
    if not r ? 'decision' then v_new.decision:=v_old.decision; end if;
    if v_new.decision is distinct from v_old.decision and not public.is_admin() then raise exception 'MARKS_FORBIDDEN'; end if;
    if v_old.id is null then
      insert into public.nippur_marks(student_id,subject_id,academic_year_id,m11,m12,m13,mid,m21,m22,m23,final_exam,second_round,third_round,decision,updated_by)
      values(v_new.student_id,p_subject,v_year,v_new.m11,v_new.m12,v_new.m13,v_new.mid,v_new.m21,v_new.m22,v_new.m23,v_new.final_exam,v_new.second_round,v_new.third_round,v_new.decision,auth.uid())
      returning * into v_new;
    else
      if (v_old.m11,v_old.m12,v_old.m13,v_old.mid,v_old.m21,v_old.m22,v_old.m23,v_old.final_exam,v_old.second_round,v_old.third_round,v_old.decision)
         is not distinct from (v_new.m11,v_new.m12,v_new.m13,v_new.mid,v_new.m21,v_new.m22,v_new.m23,v_new.final_exam,v_new.second_round,v_new.third_round,v_new.decision) then continue; end if;
      update public.nippur_marks set m11=v_new.m11,m12=v_new.m12,m13=v_new.m13,mid=v_new.mid,m21=v_new.m21,m22=v_new.m22,m23=v_new.m23,
        final_exam=v_new.final_exam,second_round=v_new.second_round,third_round=v_new.third_round,decision=v_new.decision,
        revision=v_old.revision+1,updated_by=auth.uid(),updated_at=now() where id=v_old.id returning * into v_new;
    end if;
    insert into public.nippur_marks_audit(marks_id,changed_by,old_values,new_values)
      values(v_new.id,auth.uid(),case when v_old.id is null then null else to_jsonb(v_old) end,to_jsonb(v_new));
    v_saved:=v_saved+1;
  end loop;
  return jsonb_build_object('saved',v_saved);
end $$;

-- The school logo, kept centrally so every device prints the same one.
create table public.nippur_identity(
  id smallint primary key default 1 check(id=1),
  logo text check(logo is null or (logo ~ '^data:image/(png|jpeg);base64,' and length(logo)<=1500000)),
  updated_at timestamptz not null default now());
insert into public.nippur_identity(id) values(1);
alter table public.nippur_identity enable row level security;
revoke all on public.nippur_identity from public, anon, authenticated;
grant select, update on public.nippur_identity to authenticated;
create policy nippur_identity_read on public.nippur_identity for select to authenticated using(true);
create policy nippur_identity_write on public.nippur_identity for update to authenticated using(public.is_admin()) with check(public.is_admin());
