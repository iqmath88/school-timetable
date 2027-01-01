-- Messages of the administration to teachers. teacher_id null = every teacher.
-- Rollback: drop table public.nippur_message_reads; drop table public.nippur_messages;
create table public.nippur_messages(
  id bigint generated always as identity primary key,
  teacher_id uuid references public.teachers(id) on delete cascade,
  body text not null check(length(btrim(body)) between 1 and 1000),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
create table public.nippur_message_reads(
  message_id bigint not null references public.nippur_messages(id) on delete cascade,
  user_id uuid not null default auth.uid(),
  read_at timestamptz not null default now(),
  primary key(message_id,user_id)
);
alter table public.nippur_messages enable row level security;
alter table public.nippur_message_reads enable row level security;
revoke all on public.nippur_messages,public.nippur_message_reads from public,anon,authenticated;
grant select,delete on public.nippur_messages to authenticated;
grant insert(teacher_id,body) on public.nippur_messages to authenticated;
grant select on public.nippur_message_reads to authenticated;
grant insert(message_id) on public.nippur_message_reads to authenticated;
create policy nippur_messages_read on public.nippur_messages for select to authenticated using (
 public.is_admin() or exists(select 1 from public.teachers t join public.profiles p on p.id=t.user_id
   where t.user_id=(select auth.uid()) and p.is_active and (nippur_messages.teacher_id is null or nippur_messages.teacher_id=t.id)));
create policy nippur_messages_add on public.nippur_messages for insert to authenticated with check (public.is_admin());
create policy nippur_messages_remove on public.nippur_messages for delete to authenticated using (public.is_admin());
create policy nippur_message_reads_read on public.nippur_message_reads for select to authenticated using (public.is_admin() or user_id=(select auth.uid()));
create policy nippur_message_reads_add on public.nippur_message_reads for insert to authenticated with check (
 user_id=(select auth.uid()) and exists(select 1 from public.nippur_messages m where m.id=message_id));
