-- Open registration: every registered user gets access, the allowed_emails whitelist is no longer consulted.
-- The RLS policies keep calling is_allowed(), so this one function is the switch.
-- allowed_emails itself is kept (closed to clients): joining it back here restores the whitelist.
-- An unconfirmed or anonymous user still gets nothing.
create or replace function public.is_allowed() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
    from auth.users u
    where u.id = auth.uid()
      and u.email_confirmed_at is not null
  )
$$;
revoke execute on function public.is_allowed() from public, anon;
grant execute on function public.is_allowed() to authenticated;
