-- Timetable and settings sync between the administration's devices.
-- Membership follows public.profiles: active admin accounts only. Nobody can create schools from the browser.
create table public.schools (
 id uuid primary key default gen_random_uuid(),
 name text not null check(length(trim(name)) between 2 and 120),
 created_at timestamptz not null default now()
);
create table public.school_members (
 school_id uuid not null references public.schools(id) on delete cascade,
 user_id uuid not null references auth.users(id) on delete cascade,
 role text not null check(role='admin'),
 teacher_ref text,
 created_at timestamptz not null default now(),
 primary key(school_id,user_id)
);
create table public.school_states (
 school_id uuid primary key references public.schools(id) on delete cascade,
 payload jsonb not null check(jsonb_typeof(payload)='object'),
 revision bigint not null default 1,
 updated_by uuid references auth.users(id) on delete set null,
 updated_at timestamptz not null default now()
);
create table public.school_state_history (
 id bigint generated always as identity primary key,
 school_id uuid not null references public.schools(id) on delete cascade,
 revision bigint not null,
 payload jsonb not null,
 saved_by uuid references auth.users(id) on delete set null,
 saved_at timestamptz not null default now()
);
create index school_members_user_idx on public.school_members(user_id);
create index school_state_history_idx on public.school_state_history(school_id,revision desc);

alter table public.schools enable row level security;
alter table public.school_members enable row level security;
alter table public.school_states enable row level security;
alter table public.school_state_history enable row level security;
revoke all on public.schools,public.school_members,public.school_states,public.school_state_history from public,anon,authenticated;
grant select on public.schools,public.school_members,public.school_states,public.school_state_history to authenticated;

create policy "schools member read" on public.schools for select to authenticated using (
 exists(select 1 from public.school_members m where m.school_id=schools.id and m.user_id=(select auth.uid())));
create policy "members self read" on public.school_members for select to authenticated using (user_id=(select auth.uid()));
create policy "states member read" on public.school_states for select to authenticated using (
 exists(select 1 from public.school_members m where m.school_id=school_states.school_id and m.user_id=(select auth.uid())));
create policy "history member read" on public.school_state_history for select to authenticated using (
 exists(select 1 from public.school_members m where m.school_id=school_state_history.school_id and m.user_id=(select auth.uid())));

insert into public.schools(name) values('ثانوية المتفوقين الثانية');

create function public.nippur_sync_membership() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if tg_op='DELETE' or new.role::text<>'admin' or new.is_active is not true then
  delete from public.school_members where user_id=case when tg_op='DELETE' then old.id else new.id end;
 else
  insert into public.school_members(school_id,user_id,role)
   select s.id,new.id,'admin' from public.schools s on conflict do nothing;
 end if;
 return null;
end $$;
revoke all on function public.nippur_sync_membership() from public,anon,authenticated;
create trigger nippur_sync_membership after insert or update of role,is_active or delete on public.profiles
 for each row execute function public.nippur_sync_membership();
insert into public.school_members(school_id,user_id,role)
 select s.id,p.id,'admin' from public.schools s cross join public.profiles p
 where p.role::text='admin' and p.is_active;

create function public.save_masar_school_state(p_school_id uuid,p_expected_revision bigint,p_payload jsonb)
returns bigint language plpgsql security definer set search_path='' as $$
declare uid uuid:=auth.uid(); oldrev bigint; oldpayload jsonb; newrev bigint;
begin
 if uid is null then raise exception 'Authentication required'; end if;
 if not exists(select 1 from public.school_members m where m.school_id=p_school_id and m.user_id=uid) then
  raise exception 'Not permitted to write this school';
 end if;
 if p_payload is null or jsonb_typeof(p_payload)<>'object' or not(p_payload ? 'timetable' and p_payload ? 'sections' and p_payload ? 'assignments') then
  raise exception 'Invalid school payload';
 end if;
 perform 1 from public.schools s where s.id=p_school_id for update;
 select revision,payload into oldrev,oldpayload from public.school_states where school_id=p_school_id for update;
 if oldrev is distinct from p_expected_revision then raise exception 'Revision conflict: cloud data changed. Download latest before saving.'; end if;
 if oldrev is null then
  insert into public.school_states(school_id,payload,revision,updated_by) values(p_school_id,p_payload,1,uid);
  return 1;
 end if;
 insert into public.school_state_history(school_id,revision,payload,saved_by) values(p_school_id,oldrev,oldpayload,uid);
 delete from public.school_state_history where school_id=p_school_id and id not in (
  select id from public.school_state_history where school_id=p_school_id order by revision desc limit 20);
 newrev:=oldrev+1;
 update public.school_states set payload=p_payload,revision=newrev,updated_by=uid,updated_at=now() where school_id=p_school_id;
 return newrev;
end $$;
revoke all on function public.save_masar_school_state(uuid,bigint,jsonb) from public,anon;
grant execute on function public.save_masar_school_state(uuid,bigint,jsonb) to authenticated;
