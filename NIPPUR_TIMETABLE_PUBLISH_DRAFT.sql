-- DRAFT: not applied to any remote database. Publishes the approved timetable atomically.
create table public.timetable_publications(
  id uuid primary key default gen_random_uuid(), academic_year_id uuid not null, created_by uuid not null default auth.uid(),
  created_at timestamptz not null default now(), added int not null, removed int not null, previous_rows jsonb not null);
alter table public.timetable_publications enable row level security;
create policy publications_admin on public.timetable_publications for all using (public.is_admin()) with check (public.is_admin());
revoke all on public.timetable_publications from anon, authenticated;
grant select, insert on public.timetable_publications to authenticated;

create function public.nippur_publish_timetable(p_year uuid, p_rows jsonb, p_expected text default null, p_apply boolean default false)
returns jsonb language plpgsql security invoker set search_path to '' as $$
declare v_token text; v_previous jsonb; v_add int; v_remove int; v_bad int;
begin
  if auth.uid() is null or not coalesce(public.is_admin(),false) then raise exception 'Admin access required'; end if;
  if p_rows is null or jsonb_typeof(p_rows)<>'array' or jsonb_array_length(p_rows) not between 1 and 2000 then raise exception 'Invalid timetable'; end if;
  lock table public.timetable in share row exclusive mode;

  drop table if exists pg_temp.new_rows;
  create temporary table new_rows on commit drop as
    select (r->>'assignment_id')::uuid assignment_id, (r->>'day_of_week')::int day_of_week, (r->>'period_number')::int period_number,
           coalesce((r->>'is_locked')::boolean,false) is_locked from jsonb_array_elements(p_rows) r;

  select count(*) into v_bad from pg_temp.new_rows n where not exists(select 1 from public.teacher_assignments a
    where a.id=n.assignment_id and a.academic_year_id=p_year and a.status='active');
  if v_bad>0 then raise exception 'Unknown or inactive assignment (% lessons)', v_bad; end if;
  if exists(select 1 from pg_temp.new_rows n left join public.timetable_day_settings d on d.academic_year_id=p_year and d.day_of_week=n.day_of_week
            where d.day_of_week is null or not d.is_working_day or n.period_number not between 1 and d.periods_count)
    then raise exception 'Lesson outside school days or periods'; end if;
  if exists(select 1 from pg_temp.new_rows n join public.teacher_assignments a on a.id=n.assignment_id
            group by a.teacher_id,n.day_of_week,n.period_number having count(*)>1) then raise exception 'Teacher clash'; end if;
  if exists(select 1 from pg_temp.new_rows n join public.teacher_assignments a on a.id=n.assignment_id
            group by a.section_id,n.day_of_week,n.period_number having count(*)>1) then raise exception 'Section clash'; end if;
  if exists(select 1 from public.teacher_assignments a join public.assignment_timetable_rules r on r.assignment_id=a.id
            where a.academic_year_id=p_year and a.status='active'
              and r.weekly_periods<>(select count(*) from pg_temp.new_rows n where n.assignment_id=a.id))
    then raise exception 'Weekly lesson count mismatch'; end if;

  select coalesce(jsonb_agg(jsonb_build_object('assignment_id',t.assignment_id,'day_of_week',t.day_of_week,'period_number',t.period_number,
           'is_locked',t.is_locked) order by t.assignment_id,t.day_of_week,t.period_number),'[]'::jsonb) into v_previous
    from public.timetable t join public.teacher_assignments a on a.id=t.assignment_id where a.academic_year_id=p_year and t.is_active;
  v_token:=md5(v_previous::text);
  select count(*) into v_add from pg_temp.new_rows n where not exists(select 1 from public.timetable t where t.is_active
    and (t.assignment_id,t.day_of_week,t.period_number)=(n.assignment_id,n.day_of_week,n.period_number));
  select count(*) into v_remove from public.timetable t join public.teacher_assignments a on a.id=t.assignment_id
    where a.academic_year_id=p_year and t.is_active and not exists(select 1 from pg_temp.new_rows n
    where (n.assignment_id,n.day_of_week,n.period_number)=(t.assignment_id,t.day_of_week,t.period_number));

  if p_apply then
    if p_expected is distinct from v_token then raise exception 'Timetable changed since preview'; end if;
    if v_add+v_remove>0 then
      insert into public.timetable_publications(academic_year_id,added,removed,previous_rows) values(p_year,v_add,v_remove,v_previous);
      delete from public.timetable t using public.teacher_assignments a where a.id=t.assignment_id and a.academic_year_id=p_year
        and not exists(select 1 from pg_temp.new_rows n where (n.assignment_id,n.day_of_week,n.period_number)=(t.assignment_id,t.day_of_week,t.period_number));
      insert into public.timetable(assignment_id,day_of_week,period_number,is_locked,is_active)
        select assignment_id,day_of_week,period_number,is_locked,true from pg_temp.new_rows
        on conflict (assignment_id,day_of_week,period_number) do update set is_active=true, is_locked=excluded.is_locked;
    end if;
  end if;
  return jsonb_build_object('token',v_token,'added',v_add,'removed',v_remove,'applied',p_apply and v_add+v_remove>0);
end $$;
revoke all on function public.nippur_publish_timetable(uuid,jsonb,text,boolean) from public, anon;
grant execute on function public.nippur_publish_timetable(uuid,jsonb,text,boolean) to authenticated;
