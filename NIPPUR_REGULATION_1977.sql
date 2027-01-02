-- Secondary schools regulation 2/1977, article 45: attendance marks are taken for absence without an excuse only;
-- more than 45 school days of absence, whatever the excuse, bars the final exam (exam_review_indicator).
-- Replaces NIPPUR_EXCUSED_COUNTS.sql. Same columns; no attendance record changes.
create or replace view public.nippur_attendance_summary_2026 with (security_invoker=true) as
with records as (
  select * from public.nippur_attendance
  where attendance_date >= date '2026-09-01' and attendance_date < date '2027-09-01'
), totals as (
  select s.id as student_id, s.student_code, s.full_name, s.section_id,
    count(a.id) filter (where a.period=0 and a.status='absent') as absent_days,
    count(a.id) filter (where a.period=0 and a.status='excused') as excused_days,
    count(a.id) filter (where a.period>0 and a.status='absent' and not exists (
      select 1 from records b where b.student_id=a.student_id and b.attendance_date=a.attendance_date and b.period=0 and b.status in ('absent','excused'))) as absent_lessons,
    count(a.id) filter (where a.period>0 and a.status in ('absent','excused') and not exists (
      select 1 from records b where b.student_id=a.student_id and b.attendance_date=a.attendance_date and b.period=0 and b.status in ('absent','excused'))) as all_lessons,
    count(a.id) filter (where a.period>0 and a.status='absent' and a.period_estimated = true and not exists (
      select 1 from records b where b.student_id=a.student_id and b.attendance_date=a.attendance_date and b.period=0 and b.status in ('absent','excused'))) as estimated_lessons
  from public.students s left join records a on a.student_id=s.id
  where s.status='active'
  group by s.id, s.student_code, s.full_name, s.section_id
), calculated as (
  select totals.*, totals.absent_lessons/4 as converted_days, totals.absent_lessons%4 as remaining_lessons,
    totals.absent_days + totals.absent_lessons/4 as total_absence_days,
    totals.absent_days + totals.excused_days + totals.all_lessons/4 as with_excuses
  from totals
)
select student_id, student_code, full_name, section_id, absent_days, excused_days, absent_lessons, estimated_lessons,
  converted_days, remaining_lessons, total_absence_days,
  total_absence_days*2 as deducted_marks,
  greatest(0::bigint, 100-total_absence_days*2) as attendance_grade,
  (total_absence_days*2 >= 51) as failure_indicator,
  with_excuses as total_days_with_excuses,
  (with_excuses > 45) as exam_review_indicator
from calculated;
