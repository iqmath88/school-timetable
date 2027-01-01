-- Teachers' phone calendar: the lesson times and the holidays become readable to teacher accounts.
-- The times stay edited where they are (school day screen); a trigger copies them to nippur_identity.
-- Rollback: drop trigger nippur_bell_copy on public.school_states; drop function public.nippur_copy_bell();
--   drop policy nippur_holidays_teacher_read on public.nippur_holidays; alter table public.nippur_identity drop column bell;
alter table public.nippur_identity add column bell jsonb check(jsonb_typeof(bell)='object');

create function public.nippur_copy_bell() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  if jsonb_typeof(new.payload->'bell')='object' then
    update public.nippur_identity set bell=(new.payload->'bell')-'alerts' where id=1 and bell is distinct from (new.payload->'bell')-'alerts';
  end if;
  return null;
end $$;
revoke all on function public.nippur_copy_bell() from public,anon,authenticated;
create trigger nippur_bell_copy after insert or update of payload on public.school_states
for each row execute function public.nippur_copy_bell();
update public.nippur_identity set bell=(select (payload->'bell')-'alerts' from public.school_states where jsonb_typeof(payload->'bell')='object' order by updated_at desc limit 1) where id=1;

create policy nippur_holidays_teacher_read on public.nippur_holidays for select to authenticated using (
 exists(select 1 from public.teachers t join public.profiles p on p.id=t.user_id where t.user_id=(select auth.uid()) and p.is_active));
