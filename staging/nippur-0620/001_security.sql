-- Nippur 0.9.62.0 staging-only baseline. Never apply to the existing school database.
begin;
create schema n62_private;
revoke all on schema n62_private from public;
grant usage on schema n62_private to authenticated;
create table public.n62_schools(id uuid primary key, name text not null check(length(name) between 1 and 160));
create table public.n62_members(school_id uuid references public.n62_schools(id), user_id uuid references auth.users(id), role text not null check(role in ('manager','deputy','teacher')), active boolean not null default true, primary key(school_id,user_id));
create table public.n62_sections(school_id uuid references public.n62_schools(id), id uuid, label text not null, primary key(school_id,id));
create table public.n62_students(school_id uuid, id uuid, section_id uuid not null, display_name text not null, primary key(school_id,id), foreign key(school_id,section_id) references public.n62_sections(school_id,id));
create table public.n62_assignments(school_id uuid, user_id uuid, section_id uuid, subject text check(length(subject) between 1 and 80), primary key(school_id,user_id,section_id,subject), foreign key(school_id,user_id) references public.n62_members(school_id,user_id), foreign key(school_id,section_id) references public.n62_sections(school_id,id));
create table public.n62_grades(school_id uuid, student_id uuid, subject text check(length(subject) between 1 and 80), score numeric not null check(score between 0 and 100), revision integer not null check(revision>0), primary key(school_id,student_id,subject), foreign key(school_id,student_id) references public.n62_students(school_id,id));
create table public.n62_attendance(school_id uuid, student_id uuid, day date, status text not null check(status in ('present','absent','excused','late')), revision integer not null check(revision>0), primary key(school_id,student_id,day), foreign key(school_id,student_id) references public.n62_students(school_id,id));
create table public.n62_audit(id bigint generated always as identity primary key, school_id uuid not null references public.n62_schools(id), actor uuid not null, action text not null, occurred_at timestamptz not null default clock_timestamp());
create function n62_private.role_at(s uuid) returns text language sql stable security definer set search_path='' as $$
 select m.role from public.n62_members m where m.school_id=s and m.user_id=auth.uid() and m.active
$$;
create function n62_private.assigned(s uuid, section uuid, subj text) returns boolean language sql stable security definer set search_path='' as $$
 select coalesce(n62_private.role_at(s)='teacher',false) and exists(select 1 from public.n62_assignments a where a.school_id=s and a.user_id=auth.uid() and a.section_id=section and (subj is null or a.subject=subj))
$$;
create function n62_private.can_grade(s uuid, student uuid, subj text) returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.n62_students st where st.school_id=s and st.id=student and (n62_private.role_at(s)='manager' or n62_private.assigned(s,st.section_id,subj)))
$$;
revoke all on all functions in schema n62_private from public,anon,authenticated;
grant execute on all functions in schema n62_private to authenticated;
alter table public.n62_schools enable row level security;
alter table public.n62_members enable row level security;
alter table public.n62_sections enable row level security;
alter table public.n62_students enable row level security;
alter table public.n62_assignments enable row level security;
alter table public.n62_grades enable row level security;
alter table public.n62_attendance enable row level security;
alter table public.n62_audit enable row level security;
create policy read_school on public.n62_schools for select to authenticated using(n62_private.role_at(id) is not null);
create policy read_member on public.n62_members for select to authenticated using(n62_private.role_at(school_id)='manager' or (user_id=auth.uid() and active));
create policy read_section on public.n62_sections for select to authenticated using(n62_private.role_at(school_id) in ('manager','deputy') or n62_private.assigned(school_id,id,null));
create policy read_student on public.n62_students for select to authenticated using(n62_private.role_at(school_id) in ('manager','deputy') or n62_private.assigned(school_id,section_id,null));
create policy read_assign on public.n62_assignments for select to authenticated using(n62_private.role_at(school_id)='manager' or (user_id=auth.uid() and n62_private.role_at(school_id)='teacher'));
create policy read_grade on public.n62_grades for select to authenticated using(n62_private.can_grade(school_id,student_id,subject));
create policy read_attendance on public.n62_attendance for select to authenticated using(n62_private.role_at(school_id) in ('manager','deputy'));
create policy read_audit on public.n62_audit for select to authenticated using(n62_private.role_at(school_id)='manager');
revoke all on public.n62_schools,public.n62_members,public.n62_sections,public.n62_students,public.n62_assignments,public.n62_grades,public.n62_attendance,public.n62_audit from public,anon,authenticated;
revoke all on sequence public.n62_audit_id_seq from public,anon,authenticated;
grant select on public.n62_schools,public.n62_members,public.n62_sections,public.n62_students,public.n62_assignments,public.n62_grades,public.n62_attendance,public.n62_audit to authenticated;
create function public.n62_set_member(s uuid, target uuid, new_role text, enabled boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if n62_private.role_at(s) is distinct from 'manager' or target=auth.uid() or new_role is null or new_role not in ('teacher','deputy') or enabled is null then raise exception 'not authorized' using errcode='42501'; end if;
 -- Managers cannot create or change other managers; identities must be provisioned separately.
 insert into public.n62_members(school_id,user_id,role,active) values(s,target,new_role,enabled)
 on conflict(school_id,user_id) do update set role=excluded.role,active=excluded.active where public.n62_members.role<>'manager';
 if not found then raise exception 'manager account protected' using errcode='42501'; end if;
 if not enabled or new_role<>'teacher' then delete from public.n62_assignments where school_id=s and user_id=target; end if;
 insert into public.n62_audit(school_id,actor,action) values(s,auth.uid(),'member.change');
end $$;
create function public.n62_set_assignment(s uuid, target uuid, section uuid, subj text, enabled boolean) returns void language plpgsql security definer set search_path='' as $$
begin
 if n62_private.role_at(s) is distinct from 'manager' or enabled is null or subj is null or not exists(select 1 from public.n62_members m where m.school_id=s and m.user_id=target and m.active and m.role='teacher') then raise exception 'not authorized' using errcode='42501'; end if;
 if enabled then insert into public.n62_assignments values(s,target,section,subj) on conflict do nothing; else delete from public.n62_assignments where school_id=s and user_id=target and section_id=section and subject=subj; end if;
 insert into public.n62_audit(school_id,actor,action) values(s,auth.uid(),'assignment.change');
end $$;
create function public.n62_save_grade(s uuid, student uuid, subj text, value numeric, expected integer) returns integer language plpgsql security definer set search_path='' as $$
declare rev integer;
begin
 if n62_private.can_grade(s,student,subj) is not true then raise exception 'not authorized' using errcode='42501'; end if;
 if subj is null or value is null or expected is null or expected<0 then raise exception 'invalid input' using errcode='22023'; end if;
 if expected=0 then insert into public.n62_grades values(s,student,subj,value,1) on conflict do nothing returning revision into rev;
 else update public.n62_grades set score=value,revision=revision+1 where school_id=s and student_id=student and subject=subj and revision=expected returning revision into rev; end if;
 if rev is null then raise exception 'revision conflict' using errcode='40001'; end if;
 insert into public.n62_audit(school_id,actor,action) values(s,auth.uid(),'grade.save');
 return rev;
end $$;
create function public.n62_save_attendance(s uuid, student uuid, d date, state text, expected integer) returns integer language plpgsql security definer set search_path='' as $$
declare rev integer;
begin
 if coalesce(n62_private.role_at(s) in ('manager','deputy'),false) is not true or not exists(select 1 from public.n62_students st where st.school_id=s and st.id=student) then raise exception 'not authorized' using errcode='42501'; end if;
 if d is null or state is null or expected is null or expected<0 then raise exception 'invalid input' using errcode='22023'; end if;
 if expected=0 then insert into public.n62_attendance values(s,student,d,state,1) on conflict do nothing returning revision into rev;
 else update public.n62_attendance set status=state,revision=revision+1 where school_id=s and student_id=student and day=d and revision=expected returning revision into rev; end if;
 if rev is null then raise exception 'revision conflict' using errcode='40001'; end if;
 insert into public.n62_audit(school_id,actor,action) values(s,auth.uid(),'attendance.save');
 return rev;
end $$;
revoke all on function public.n62_set_member(uuid,uuid,text,boolean),public.n62_set_assignment(uuid,uuid,uuid,text,boolean),public.n62_save_grade(uuid,uuid,text,numeric,integer),public.n62_save_attendance(uuid,uuid,date,text,integer) from public,anon,authenticated;
grant execute on function public.n62_set_member(uuid,uuid,text,boolean),public.n62_set_assignment(uuid,uuid,uuid,text,boolean),public.n62_save_grade(uuid,uuid,text,numeric,integer),public.n62_save_attendance(uuid,uuid,date,text,integer) to authenticated;
commit;
