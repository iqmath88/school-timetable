-- Helper functions used by row level security must not be callable without signing in.
revoke execute on function public.current_user_role(), public.is_admin(),
  public.student_in_assignment(uuid,uuid), public.teacher_has_assignment(uuid) from public, anon;
grant execute on function public.current_user_role(), public.is_admin(),
  public.student_in_assignment(uuid,uuid), public.teacher_has_assignment(uuid) to authenticated, service_role;
-- An event trigger function; nobody calls it directly.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;
