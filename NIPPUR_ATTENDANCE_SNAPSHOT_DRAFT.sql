-- Draft only. Review and test on disposable database before applying.
BEGIN;
ALTER TABLE public.nippur_attendance
 ADD COLUMN IF NOT EXISTS subject_snapshot text,
 ADD COLUMN IF NOT EXISTS teacher_snapshot text,
 ADD COLUMN IF NOT EXISTS section_snapshot text,
 ADD COLUMN IF NOT EXISTS timetable_reference text,
 ADD COLUMN IF NOT EXISTS snapshot_recorded_at timestamptz;
ALTER TABLE public.nippur_attendance ADD CONSTRAINT nippur_attendance_snapshot_consistency CHECK (
 (subject_snapshot IS NULL AND teacher_snapshot IS NULL AND section_snapshot IS NULL AND timetable_reference IS NULL AND snapshot_recorded_at IS NULL)
 OR (period > 0 AND nullif(btrim(subject_snapshot),'') IS NOT NULL AND nullif(btrim(teacher_snapshot),'') IS NOT NULL AND nullif(btrim(section_snapshot),'') IS NOT NULL AND nullif(btrim(timetable_reference),'') IS NOT NULL AND snapshot_recorded_at IS NOT NULL)
);
CREATE OR REPLACE FUNCTION public.nippur_preserve_attendance_snapshot() RETURNS trigger
LANGUAGE plpgsql SECURITY INVOKER SET search_path = '' AS $$
BEGIN
 IF OLD.snapshot_recorded_at IS NOT NULL AND
 ROW(NEW.subject_snapshot,NEW.teacher_snapshot,NEW.section_snapshot,NEW.timetable_reference,NEW.snapshot_recorded_at,NEW.student_id,NEW.attendance_date,NEW.period)
 IS DISTINCT FROM ROW(OLD.subject_snapshot,OLD.teacher_snapshot,OLD.section_snapshot,OLD.timetable_reference,OLD.snapshot_recorded_at,OLD.student_id,OLD.attendance_date,OLD.period)
 THEN RAISE EXCEPTION 'Historical attendance snapshot cannot be overwritten'; END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER nippur_preserve_attendance_snapshot BEFORE UPDATE ON public.nippur_attendance FOR EACH ROW EXECUTE FUNCTION public.nippur_preserve_attendance_snapshot();
-- No historical backfill: the current timetable is not evidence of past lessons.
ROLLBACK;
