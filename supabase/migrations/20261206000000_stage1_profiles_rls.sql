-- Stage 1: public profiles, row-level security, and the sign-up profile trigger.
--
-- Credentials and sessions live in Supabase Auth (the auth schema). This table
-- holds only public, user-chosen profile fields. No email, phone, IP address,
-- or other personal data is stored here.

-- ---------------------------------------------------------------------------
-- Table
-- ---------------------------------------------------------------------------

create table public.profiles (
  -- Same id as the Supabase Auth user; deleting the auth user deletes the profile.
  id uuid primary key references auth.users (id) on delete cascade,
  -- Lowercase handle, 3-32 characters: a-z, 0-9, underscore.
  username text not null unique
    constraint profiles_username_format check (username ~ '^[a-z0-9_]{3,32}$'),
  display_name text
    constraint profiles_display_name_length check (
      display_name is null or char_length(display_name) between 1 and 64
    ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

comment on table public.profiles is
  'Public profile fields for each Supabase Auth user. Contains no contact details.';

-- ---------------------------------------------------------------------------
-- Functions
-- ---------------------------------------------------------------------------

-- Keeps updated_at accurate. Runs as the invoking role; it only touches NEW.
create function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- Creates the profile for each new Auth user. The username comes from the
-- sign-up metadata. If it is missing or invalid, the insert fails and the
-- whole sign-up is rolled back, so no account exists without a profile.
-- SECURITY DEFINER lets the trigger insert the row even though no client role
-- has an insert grant on public.profiles. search_path is empty, so every name
-- is schema-qualified and cannot be hijacked by a search_path change.
create function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, username)
  values (new.id, new.raw_user_meta_data ->> 'username');
  return new;
end;
$$;

-- Trigger functions must not be callable through the API.
revoke all on function public.set_updated_at() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- Privileges (column-level, applied before RLS)
-- ---------------------------------------------------------------------------

-- Start from no access. Supabase's default grants would otherwise give anon
-- and authenticated full access to new public tables.
revoke all on table public.profiles from anon, authenticated;

-- Signed-in users may read profiles. Anon gets nothing.
grant select on table public.profiles to authenticated;

-- Signed-in users may change only their own display fields. id, created_at,
-- and updated_at are not writable by clients. There is no insert or delete grant.
grant update (username, display_name) on table public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- Row-level security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;

-- Authenticated users can read every profile row. The check requires a
-- signed-in JWT, so this policy does not apply to anon.
create policy profiles_select_signed_in
  on public.profiles
  for select
  to authenticated
  using ((select auth.uid()) is not null);

-- Users can update only their own row. USING and WITH CHECK both pin the row
-- to the caller, so the update cannot move the row to another user's id.
create policy profiles_update_own
  on public.profiles
  for update
  to authenticated
  using ((select auth.uid()) = id)
  with check ((select auth.uid()) = id);

-- Restrictive deny for anon. A restrictive policy is ANDed with every other
-- policy, so a permissive policy added for anon later still cannot expose rows.
create policy profiles_anon_deny
  on public.profiles
  as restrictive
  for all
  to anon
  using (false)
  with check (false);

-- ---------------------------------------------------------------------------
-- Session list for the signed-in user
-- ---------------------------------------------------------------------------

-- Supabase Auth has no client API for listing sessions. This function reads
-- the caller's own rows from auth.sessions and returns only timestamps and the
-- user agent string. IP addresses are deliberately not returned.
-- SECURITY DEFINER is needed because client roles cannot read the auth schema.
-- The filter uses auth.uid(), so a caller can only ever see their own sessions.
create function public.list_my_sessions()
returns table (
  session_id uuid,
  created_at timestamptz,
  updated_at timestamptz,
  not_after timestamptz,
  user_agent text
)
language sql
stable
security definer
set search_path = ''
as $$
  select
    s.id::uuid,
    s.created_at::timestamptz,
    s.updated_at::timestamptz,
    s.not_after::timestamptz,
    s.user_agent::text
  from auth.sessions as s
  where s.user_id = (select auth.uid())
  order by s.created_at desc
$$;

revoke all on function public.list_my_sessions() from public, anon;
grant execute on function public.list_my_sessions() to authenticated;
