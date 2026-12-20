-- Review existing schema before applying. Intentionally rolls back.
BEGIN;
CREATE TABLE public.nippur_teacher_duty (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 teacher_id uuid NOT NULL REFERENCES public.teachers(id) ON DELETE RESTRICT,
 duty_date date NOT NULL,
 status text NOT NULL CHECK(status IN ('present','absent','leave','late')),
 note text CHECK(length(note)<=500),
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(teacher_id,duty_date)
);
ALTER TABLE public.nippur_teacher_duty ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.nippur_teacher_duty FROM PUBLIC,anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.nippur_teacher_duty TO authenticated;
CREATE POLICY nippur_duty_read ON public.nippur_teacher_duty FOR SELECT TO authenticated USING(public.is_admin());
CREATE POLICY nippur_duty_insert ON public.nippur_teacher_duty FOR INSERT TO authenticated WITH CHECK(public.is_admin());
CREATE POLICY nippur_duty_update ON public.nippur_teacher_duty FOR UPDATE TO authenticated USING(public.is_admin()) WITH CHECK(public.is_admin());
ROLLBACK;
