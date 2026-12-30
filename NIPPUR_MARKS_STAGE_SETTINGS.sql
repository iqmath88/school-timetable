-- One settings row per stage: id is the stage level (1..6). Existing values are copied to every stage.
-- Rollback: delete from public.nippur_marks_settings where id<>1;
--   alter table public.nippur_marks_settings drop constraint nippur_marks_settings_id_check, add check(id=1);
alter table public.nippur_marks_settings drop constraint nippur_marks_settings_id_check;
alter table public.nippur_marks_settings add constraint nippur_marks_settings_id_check check(id between 1 and 6);
insert into public.nippur_marks_settings(id,third_round,individual_min,general_average,general_min,retake_limit,excluded_subjects)
select level,s.third_round,s.individual_min,s.general_average,s.general_min,s.retake_limit,s.excluded_subjects
from public.nippur_marks_settings s cross join generate_series(2,6) level where s.id=1;
