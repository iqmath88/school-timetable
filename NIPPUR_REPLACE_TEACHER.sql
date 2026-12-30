-- Moves chosen assignments from one teacher to others, keeping every lesson in place except the
-- swaps the administrator picked. The old assignment is ended, not deleted, so history stays.
create table public.nippur_teacher_replacements(
  id uuid primary key default gen_random_uuid(), created_at timestamptz not null default now(),
  created_by uuid not null default auth.uid(), old_teacher uuid not null, moves jsonb not null, slots jsonb not null);
alter table public.nippur_teacher_replacements enable row level security;
create policy replacements_admin on public.nippur_teacher_replacements for all using (public.is_admin()) with check (public.is_admin());
revoke all on public.nippur_teacher_replacements from anon, authenticated;
grant select, insert on public.nippur_teacher_replacements to authenticated;

create function public.nippur_replace_teacher(p_old uuid, p_moves jsonb, p_slots jsonb default '[]'::jsonb)
returns jsonb language plpgsql security invoker set search_path to '' as $$
declare v_today date := (now() at time zone 'Asia/Baghdad')::date; m record; v_teacher uuid; v_new uuid;
  v_a public.teacher_assignments; v_name text; v_done jsonb := '[]'::jsonb; v_n int; v_ids uuid[] := '{}';
begin
  if auth.uid() is null or not coalesce(public.is_admin(),false) then raise exception 'Admin access required'; end if;
  if jsonb_typeof(p_moves)<>'array' or jsonb_array_length(p_moves) not between 1 and 200
     or jsonb_typeof(p_slots)<>'array' or jsonb_array_length(p_slots)>400 then raise exception 'Invalid request'; end if;
  lock table public.teacher_assignments, public.timetable in share row exclusive mode;

  drop table if exists pg_temp.slot_moves;
  create temporary table slot_moves on commit drop as
    select (r->>'timetable_id')::uuid timetable_id, (r->>'from_day')::int as from_day, (r->>'from_period')::int from_period,
           (r->>'day')::int as day, (r->>'period')::int as period from jsonb_array_elements(p_slots) r;
  if exists(select 1 from pg_temp.slot_moves s where not exists(select 1 from public.timetable t where t.id=s.timetable_id
      and t.is_active and not t.is_locked and t.day_of_week=s.from_day and t.period_number=s.from_period))
    then raise exception 'Timetable changed, reload and try again'; end if;
  if (select count(*)<>count(distinct timetable_id) from pg_temp.slot_moves) then raise exception 'Invalid request'; end if;
  if exists(select 1 from pg_temp.slot_moves s join public.timetable t on t.id=s.timetable_id
      join public.teacher_assignments a on a.id=t.assignment_id
      left join public.timetable_day_settings d on d.academic_year_id=a.academic_year_id and d.day_of_week=s.day
      where d.day_of_week is null or not d.is_working_day or s.period not between 1 and d.periods_count)
    then raise exception 'Lesson outside school days or periods'; end if;
  -- Two passes so that a swap never collides with itself on the way.
  update public.timetable t set period_number=s.period+100, day_of_week=s.day from pg_temp.slot_moves s where t.id=s.timetable_id;
  update public.timetable t set period_number=s.period from pg_temp.slot_moves s where t.id=s.timetable_id;

  for m in select (r->>'assignment_id')::uuid assignment_id, (r->>'teacher_id')::uuid teacher_id,
                  nullif(btrim(r->>'teacher_name'),'') teacher_name from jsonb_array_elements(p_moves) r loop
    select * into v_a from public.teacher_assignments where id=m.assignment_id and teacher_id=p_old and status='active';
    if not found then raise exception 'Assignment changed, reload and try again'; end if;
    v_teacher := m.teacher_id;
    if v_teacher is null then
      v_name := m.teacher_name;
      if v_name is null or length(v_name)>120 then raise exception 'Teacher name required'; end if;
      select id into v_teacher from public.teachers where full_name=v_name order by created_at limit 1;
      if v_teacher is null then insert into public.teachers(full_name) values(v_name) returning id into v_teacher; end if;
    end if;
    if v_teacher=p_old or not exists(select 1 from public.teachers where id=v_teacher) then raise exception 'Unknown replacement teacher'; end if;
    insert into public.teacher_assignments(teacher_id,subject_id,section_id,academic_year_id,start_date,status)
      values(v_teacher,v_a.subject_id,v_a.section_id,v_a.academic_year_id,greatest(v_today,v_a.start_date),'active') returning id into v_new;
    insert into public.assignment_timetable_rules(assignment_id,weekly_periods)
      select v_new,weekly_periods from public.assignment_timetable_rules where assignment_id=v_a.id;
    update public.timetable set assignment_id=v_new where assignment_id=v_a.id and is_active;
    update public.teacher_assignments set status='ended', end_date=greatest(v_today,start_date) where id=v_a.id;
    v_ids := v_ids || v_new;
    v_done := v_done || jsonb_build_object('old_assignment',v_a.id,'new_assignment',v_new,'teacher_id',v_teacher);
  end loop;

  -- No new clash for the teachers and sections this touched.
  with live as (
    select t.id,t.day_of_week,t.period_number,a.teacher_id,a.section_id,a.academic_year_id,a.id assignment_id
    from public.timetable t join public.teacher_assignments a on a.id=t.assignment_id where t.is_active and a.status='active'),
  touched as (select * from live where assignment_id=any(v_ids) or id in (select timetable_id from pg_temp.slot_moves))
  select count(*) into v_n from touched x join live y on y.id<>x.id and y.academic_year_id=x.academic_year_id
    and y.day_of_week=x.day_of_week and y.period_number=x.period_number
    and (y.teacher_id=x.teacher_id or y.section_id=x.section_id);
  if v_n>0 then raise exception 'Clash in teacher or section timetable'; end if;

  if not exists(select 1 from public.teacher_assignments where teacher_id=p_old and status='active') then
    update public.teachers set notes=concat_ws(' | ',nullif(notes,''),'منتقل '||v_today) where id=p_old;
  end if;
  insert into public.nippur_teacher_replacements(old_teacher,moves,slots) values(p_old,v_done,p_slots);
  return jsonb_build_object('moved',jsonb_array_length(v_done),'swapped',jsonb_array_length(p_slots));
end $$;
revoke all on function public.nippur_replace_teacher(uuid,jsonb,jsonb) from public, anon;
grant execute on function public.nippur_replace_teacher(uuid,jsonb,jsonb) to authenticated;
