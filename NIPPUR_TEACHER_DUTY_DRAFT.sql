-- Review only. No production changes: transaction rolls back.
begin;
create table public.nippur_teacher_duty (
 id uuid primary key default gen_random_uuid(),
 teacher_id uuid not null references public.teachers(id) on delete restrict,
 duty_date date not null,
 status text not null check(status in ('present','absent','leave','late')),
 note text,
 created_by uuid default auth.uid() references public.profiles(id) on delete set null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 unique(teacher_id,duty_date)
);
alter table public.nippur_teacher_duty enable row level security;
revoke all on public.nippur_teacher_duty from public,anon,authenticated;
grant select,insert,update on public.nippur_teacher_duty to authenticated;
create policy duty_read on public.nippur_teacher_duty for select to authenticated using(public.is_admin());
create policy duty_insert on public.nippur_teacher_duty for insert to authenticated with check(public.is_admin() and created_by=auth.uid());
create policy duty_update on public.nippur_teacher_duty for update to authenticated using(public.is_admin()) with check(public.is_admin());
rollback;
