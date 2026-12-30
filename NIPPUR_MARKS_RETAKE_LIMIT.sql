-- More failed subjects than this after the first round means the year is failed.
-- Rollback: alter table public.nippur_marks_settings drop column retake_limit;
alter table public.nippur_marks_settings add column retake_limit smallint not null default 3 check(retake_limit between 0 and 12);
