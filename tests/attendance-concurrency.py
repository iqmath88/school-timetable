"""Real two-connection tests of public.nippur_save_attendance (copy of production logic).
Synthetic data; auth is stubbed; snapshot triggers are not reproduced. Needs DATABASE_URL (empty local DB)."""
import os, threading, time, uuid, psycopg
URL = os.environ["DATABASE_URL"]
assert "supabase" not in URL, "local database only"
SCHEMA = """
create schema auth; create function auth.uid() returns uuid language sql as $$select '00000000-0000-4000-8000-000000000001'::uuid$$;
create function public.is_admin() returns boolean language sql as 'select true';
create table public.nippur_attendance(id uuid primary key default gen_random_uuid(), student_id uuid not null, attendance_date date not null,
 period int not null check(period between 0 and 12), status text not null check(status in('present','absent','excused','late')),
 created_by uuid, updated_at timestamptz default now(), unique(student_id,attendance_date,period));
create function public.nippur_save_attendance(p_rows jsonb) returns setof public.nippur_attendance language plpgsql set search_path to '' as $$
declare v_row jsonb; v_saved public.nippur_attendance%rowtype; v_student uuid; v_date date; v_period int; v_status text;
begin
 if auth.uid() is null or not coalesce(public.is_admin(),false) then raise exception 'Admin access required'; end if;
 if p_rows is null or jsonb_typeof(p_rows)<>'array' then raise exception 'Invalid attendance batch'; end if;
 if jsonb_array_length(p_rows) not between 1 and 500 then raise exception 'Invalid batch size'; end if;
 lock table public.nippur_attendance in share row exclusive mode;
 for v_row in select value from jsonb_array_elements(p_rows) loop
  v_student:=(v_row->>'student_id')::uuid; v_date:=(v_row->>'attendance_date')::date; v_period:=(v_row->>'period')::int; v_status:=v_row->>'status';
  if v_student is null or v_date is null or v_period is null or v_period not between 0 and 12 or v_status is null
     or v_status not in('present','absent','excused','late') then raise exception 'Invalid attendance record'; end if;
  update public.nippur_attendance set status=v_status, updated_at=now() where student_id=v_student and attendance_date=v_date and period=v_period returning * into v_saved;
  if not found then insert into public.nippur_attendance(student_id,attendance_date,period,status,created_by)
    values(v_student,v_date,v_period,v_status,auth.uid()) returning * into v_saved; end if;
  return next v_saved;
 end loop;
end $$;
"""
CALL = "select * from public.nippur_save_attendance(%s::jsonb)"
A, B = str(uuid.uuid4()), str(uuid.uuid4())
def rows(*items): 
    import json
    return json.dumps([{"student_id": s, "attendance_date": "2026-10-04", "period": p, "status": st} for s, p, st in items])
def reset(): 
    with psycopg.connect(URL, autocommit=True) as c: c.execute("truncate public.nippur_attendance")
def count():
    with psycopg.connect(URL) as c: return c.execute("select count(*) from public.nippur_attendance").fetchone()[0]
def overlap(first, second, sql2=CALL):
    """Hold the first transaction open; the second must wait for it."""
    errors = []
    with psycopg.connect(URL) as one, psycopg.connect(URL) as two:
        one.execute(CALL, (first,))
        def go():
            try: two.execute(sql2, (second,) if sql2 == CALL else ()); two.commit()
            except Exception as e: errors.append(e)
        t = threading.Thread(target=go); t.start(); time.sleep(0.7)
        assert t.is_alive(), "second connection did not wait"
        one.commit(); t.join(10); assert not t.is_alive() and not errors, errors
with psycopg.connect(URL, autocommit=True) as c: c.execute(SCHEMA)

overlap(rows((A,1,"absent")), rows((A,1,"excused"))); assert count() == 1; print("PASS duplicate lesson: waits, then one row")
reset(); overlap(rows((A,1,"absent"),(B,1,"absent")), rows((B,1,"absent"),(A,1,"absent"))); assert count() == 2; print("PASS overlapping batches")
reset(); overlap(rows((A,1,"absent")), None, "update public.nippur_attendance set status='excused'"); print("PASS direct correction waits for batch")
reset()
try:
    with psycopg.connect(URL) as c: c.execute(CALL, (rows((A,1,"absent"),(B,99,"absent")),))
    raise AssertionError("invalid batch accepted")
except psycopg.errors.RaiseException: pass
assert count() == 0; print("PASS failed batch rolls back completely")
errors = []
for i in range(100):
    reset(); gate = threading.Barrier(2)
    def run(payload):
        try:
            with psycopg.connect(URL) as c: gate.wait(); c.execute(CALL, (payload,))
        except Exception as e: errors.append(e)
    ts = [threading.Thread(target=run, args=(p,)) for p in (rows((A,1,"absent"),(B,1,"absent")), rows((B,1,"excused"),(A,1,"excused")))]
    [t.start() for t in ts]; [t.join(10) for t in ts]
    assert not errors and count() == 2, errors
print("PASS 100 simultaneous rounds, no deadlock")
reset(); overlap(rows((A,0,"absent")), rows((A,1,"absent"))); assert count() == 2
print("NOTE daily and lesson absence for the same day are both accepted")

# Expected value: the real migration file replaces the function above.
with psycopg.connect(URL, autocommit=True) as c: c.execute(open(os.path.join(os.path.dirname(__file__), "..", "NIPPUR_ATTENDANCE_CONFLICT.sql")).read())
def seen(*items):
    import json
    return json.dumps([{"student_id": s, "attendance_date": "2026-10-04", "period": p, "status": st, "expected": old} for s, p, st, old in items])
def refused(payload):
    try:
        with psycopg.connect(URL) as c: c.execute(CALL, (payload,))
    except psycopg.errors.RaiseException as e: return "ATTENDANCE_CONFLICT" in str(e)
    return False
def statuses():
    with psycopg.connect(URL) as c: return sorted(r[0] for r in c.execute("select status from public.nippur_attendance"))
reset()
with psycopg.connect(URL) as c: c.execute(CALL, (seen((A,1,"absent","")),))
assert refused(seen((B,1,"absent",""), (A,1,"excused",""))); assert statuses() == ["absent"]; print("PASS stale value refuses the whole batch")
with psycopg.connect(URL) as c: c.execute(CALL, (seen((A,1,"excused","absent")),))
assert statuses() == ["excused"]; print("PASS correct expected value saves")
with psycopg.connect(URL) as c: c.execute(CALL, (seen((A,1,"excused","absent")),))
print("PASS repeating an applied change is accepted")
reset()
with psycopg.connect(URL) as one, psycopg.connect(URL) as two:
    one.execute(CALL, (seen((A,1,"absent","")),)); errors = []
    def go():
        try: two.execute(CALL, (seen((A,1,"excused","")),)); two.commit()
        except Exception as e: errors.append(e); two.rollback()
    t = threading.Thread(target=go); t.start(); time.sleep(0.7); one.commit(); t.join(10)
    assert errors and "ATTENDANCE_CONFLICT" in str(errors[0])
assert statuses() == ["absent"]; print("PASS two devices at once: second is refused")
