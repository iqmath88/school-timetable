-- School name and principal for every printout. Rollback: alter table public.nippur_identity drop column school, drop column principal;
alter table public.nippur_identity
  add column school text check(length(school)<=120),
  add column principal text check(length(principal)<=120);
