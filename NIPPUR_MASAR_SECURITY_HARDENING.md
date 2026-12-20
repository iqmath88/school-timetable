# Masar security hardening candidate — based on production metadata provided by the administrator
## Observed (2026-12-20)
- 11 audited tables have RLS and no anonymous table SELECT or write grant. The three reported attendance/warning views are security_invoker=true and have no anonymous SELECT grant.
- is_admin checks active profile. teacher_has_assignment checked assignment status, dates and active timetable, but not profile.is_active. The three helpers allowed anonymous EXECUTE and had search_path=public.
- Scores UPDATE/DELETE lacked the explicit student-in-assignment condition present on SELECT/INSERT.
## Draft changes
- Keep current admin semantics. Require an active profile for teacher assignment checks and direct own assignment SELECT, preserving historical assignment visibility for active teachers.
- Set empty search paths for the three audited schema-qualified helpers; remove anonymous/public execution, retain authenticated access.
- Explicitly scope score UPDATE/DELETE and resulting UPDATE row to the assigned student.
- No changes to the three views that already have security_invoker. No row edits, schema changes to tables, or changes to UI/attendance RPC.
## Important gates
- Draft ends in ROLLBACK, intentionally. Do not change it to COMMIT on production without review, verified backup, permission and staging tests on a copy of the deployed schema.
- Automated PostgreSQL fixture recreates only the reported subset, with synthetic identifiers and assumed teacher self-read policy. It is not a complete clone of production; no claims of a production migration or full audit.
- Teacher access to personal columns remains open: table-level SELECT on students + RLS permits access to columns of rows in assigned classes. Design a private profile table or scoped server-side projection with compatible Masar/Nippur clients before changing column grants.
- No production multi-school tenancy evidence; build and verify school isolation before public onboarding.
- Verify all exposed public tables beyond the sampled set, especially teachers, audit logs and helper/trigger grants, plus the real attendance RPC and backup/retention operations. Catalog SELECT policies were not changed.
- No production data or credentials are stored in repository.
