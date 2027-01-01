-- Phone notifications for messages of the administration. Rollback:
--   drop function public.nippur_save_push(text); drop table public.nippur_push_subscriptions; drop table public.nippur_push_keys;
-- A push carries no content, so only the device address is kept, and only of known push services.
create table public.nippur_push_subscriptions(
  endpoint text primary key check(length(endpoint)<=1000 and endpoint ~ '^https://([a-z0-9-]+\.)*(push\.apple\.com|fcm\.googleapis\.com|push\.services\.mozilla\.com|notify\.windows\.com)/'),
  user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default clock_timestamp()
);
-- The signing key of the server. Only the server function (service role) may touch it.
create table public.nippur_push_keys(
  id int primary key check(id=1),
  public_key text not null,
  private_jwk jsonb not null
);
alter table public.nippur_push_subscriptions enable row level security;
alter table public.nippur_push_keys enable row level security;
revoke all on public.nippur_push_subscriptions,public.nippur_push_keys from public,anon,authenticated;
grant select,insert,delete on public.nippur_push_subscriptions,public.nippur_push_keys to service_role;

-- A phone belongs to whoever signed in on it last.
create function public.nippur_save_push(p_endpoint text) returns void
language plpgsql security definer set search_path to '' as $$
begin
  if not exists(select 1 from public.profiles where id=auth.uid() and is_active) then raise exception 'NOT_ALLOWED'; end if;
  insert into public.nippur_push_subscriptions(endpoint,user_id) values(p_endpoint,auth.uid())
    on conflict(endpoint) do update set user_id=excluded.user_id, created_at=clock_timestamp();
  delete from public.nippur_push_subscriptions where user_id=auth.uid() and endpoint not in
    (select endpoint from public.nippur_push_subscriptions where user_id=auth.uid() order by created_at desc, endpoint limit 5);
end $$;
revoke all on function public.nippur_save_push(text) from public,anon;
grant execute on function public.nippur_save_push(text) to authenticated;
