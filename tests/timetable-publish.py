"""Tests the publish function on an empty LOCAL database with synthetic data. Needs DATABASE_URL."""
import os, json, psycopg
URL=os.environ["DATABASE_URL"]; assert "supabase" not in URL
BASE="""
do $$begin if not exists(select 1 from pg_roles where rolname='anon') then create role anon; end if;
 if not exists(select 1 from pg_roles where rolname='authenticated') then create role authenticated; end if; end$$;
create schema auth; create function auth.uid() returns uuid language sql as $$select nullif(current_setting('test.uid',true),'')::uuid$$;
create function public.is_admin() returns boolean language sql as $$select current_setting('test.admin',true)='yes'$$;
grant usage on schema auth, public to authenticated;
create table teacher_assignments(id uuid primary key, academic_year_id uuid, teacher_id int, section_id int, status text);
create table assignment_timetable_rules(assignment_id uuid primary key, weekly_periods int);
create table timetable_day_settings(academic_year_id uuid, day_of_week int, periods_count int, is_working_day boolean);
create table timetable(id uuid primary key default gen_random_uuid(), assignment_id uuid not null, day_of_week int not null,
 period_number int not null, is_active boolean not null default true, is_locked boolean not null default false,
 unique(assignment_id,day_of_week,period_number));
grant select,insert,update,delete on timetable to authenticated;
grant select on teacher_assignments, assignment_timetable_rules, timetable_day_settings to authenticated;
"""
Y="00000000-0000-4000-8000-0000000000aa"; A,B,C=("00000000-0000-4000-8000-00000000000%d"%i for i in (1,2,3))
def rows(*x): return json.dumps([{"assignment_id":a,"day_of_week":d,"period_number":p} for a,d,p in x])
with psycopg.connect(URL,autocommit=True) as c:
    c.execute(BASE); c.execute(open("NIPPUR_TIMETABLE_PUBLISH_DRAFT.sql").read())
    for a,t,s in ((A,1,1),(B,2,1),(C,1,2)):
        c.execute("insert into teacher_assignments values(%s,%s,%s,%s,'active')",(a,Y,t,s))
        c.execute("insert into assignment_timetable_rules values(%s,1)",(a,))
    for d in (1,2): c.execute("insert into timetable_day_settings values(%s,%s,3,true)",(Y,d))
    c.execute("insert into timetable(assignment_id,day_of_week,period_number) values(%s,1,1),(%s,1,2),(%s,2,1)",(A,B,C))
    c.execute("set role authenticated; set test.uid='%s'; set test.admin='yes'" % A)
    call=lambda data,token=None,apply=False: c.execute("select nippur_publish_timetable(%s,%s::jsonb,%s,%s)",(Y,data,token,apply)).fetchone()[0]
    snap=lambda: c.execute("select assignment_id::text,day_of_week,period_number from timetable order by 1").fetchall()
    before=snap(); new=rows((A,1,3),(B,1,2),(C,2,1))
    p=call(new); assert (p["added"],p["removed"],p["applied"])==(1,1,False) and snap()==before; print("PASS preview changes nothing")
    def refused(text,*args):
        try: call(*args)
        except psycopg.errors.RaiseException as e: assert text in str(e),e; assert snap()==before; return
        raise AssertionError("accepted: "+text)
    refused("Teacher clash",rows((A,1,1),(B,1,2),(C,1,1)))
    refused("Section clash",rows((A,1,2),(B,1,2),(C,2,1)))
    refused("outside school",rows((A,1,4),(B,1,2),(C,2,1)))
    refused("count mismatch",rows((A,1,1),(B,1,2)))
    refused("changed since preview",new,"stale",True)
    print("PASS invalid or stale publications are refused")
    r=call(new,p["token"],True); assert r["applied"] and (A,1,3) in snap() and len(snap())==3; print("PASS publish")
    old=c.execute("select previous_rows::text from timetable_publications").fetchone()[0]
    now=call(old); call(old,now["token"],True); assert snap()==before; print("PASS rollback from saved version")
    c.execute("set test.admin='no'")
    try: call(new); raise AssertionError("non-admin accepted")
    except psycopg.errors.RaiseException: print("PASS non-admin refused")
