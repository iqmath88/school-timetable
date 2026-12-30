-- Holiday calendar. One row per holiday date. New attendance on such a date is refused; existing
-- records stay and can still be corrected. Additive only.
-- Rollback: drop trigger nippur_attendance_holiday on public.nippur_attendance; the table can stay.
-- Applied to production on 2026-12-30 as migration nippur_holiday_calendar.
create table public.nippur_holidays(
  day date primary key,
  name text not null check(length(btrim(name)) between 1 and 120),
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now()
);
alter table public.nippur_holidays enable row level security;
revoke all on public.nippur_holidays from public,anon,authenticated;
grant select,insert,delete on public.nippur_holidays to authenticated;
create policy nippur_holidays_admin_read on public.nippur_holidays for select to authenticated using (public.is_admin());
create policy nippur_holidays_admin_add on public.nippur_holidays for insert to authenticated with check (public.is_admin());
create policy nippur_holidays_admin_remove on public.nippur_holidays for delete to authenticated using (public.is_admin());

create function public.nippur_block_holiday_attendance() returns trigger
language plpgsql security definer set search_path to '' as $$
begin
  if exists(select 1 from public.nippur_holidays where day=new.attendance_date)
     and not exists(select 1 from public.nippur_attendance where student_id=new.student_id and attendance_date=new.attendance_date and period=new.period)
  then raise exception 'HOLIDAY_DATE'; end if;
  return new;
end $$;
revoke all on function public.nippur_block_holiday_attendance() from public,anon,authenticated;
create trigger nippur_attendance_holiday before insert on public.nippur_attendance
for each row execute function public.nippur_block_holiday_attendance();
