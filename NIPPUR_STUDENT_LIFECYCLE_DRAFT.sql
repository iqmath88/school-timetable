-- Review in a disposable database first. This draft intentionally rolls back.
BEGIN;
CREATE TABLE public.nippur_student_history (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 student_id uuid NOT NULL REFERENCES public.students(id) ON DELETE RESTRICT,
 old_section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE RESTRICT,
 new_section_id uuid NOT NULL REFERENCES public.sections(id) ON DELETE RESTRICT,
 old_status text NOT NULL,
 new_status text NOT NULL,
 changed_at timestamptz NOT NULL DEFAULT now(),
 changed_by uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
 CHECK (old_section_id <> new_section_id OR old_status <> new_status)
);
CREATE INDEX nippur_student_history_lookup ON public.nippur_student_history(student_id,changed_at);
ALTER TABLE public.nippur_student_history ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.nippur_student_history FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.nippur_student_history TO authenticated;
CREATE POLICY nippur_history_admin_read ON public.nippur_student_history FOR SELECT TO authenticated USING (public.is_admin());
CREATE FUNCTION public.nippur_record_student_history() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' AS $$
BEGIN
 IF OLD.section_id IS DISTINCT FROM NEW.section_id OR OLD.status IS DISTINCT FROM NEW.status THEN
  INSERT INTO public.nippur_student_history(student_id,old_section_id,new_section_id,old_status,new_status,changed_by)
  VALUES(OLD.id,OLD.section_id,NEW.section_id,OLD.status,NEW.status,auth.uid());
 END IF;
 RETURN NEW;
END;
$$;
REVOKE ALL ON FUNCTION public.nippur_record_student_history() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER nippur_student_history_after_update AFTER UPDATE OF section_id,status ON public.students
FOR EACH ROW EXECUTE FUNCTION public.nippur_record_student_history();
ROLLBACK;
