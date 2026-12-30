-- Order of subjects in the mark register and result cards, per stage.
-- Rollback: alter table public.nippur_marks_settings drop column subject_order;
alter table public.nippur_marks_settings add column subject_order uuid[] not null default '{}';
