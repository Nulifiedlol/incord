-- Local stand-in for the parts of Supabase's managed `auth` schema and roles
-- that the Stage 1 migration depends on. Used only by the database tests.
-- The real Supabase Auth service owns these objects in hosted and CLI projects.

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

create schema auth;

create table auth.users (
  id uuid primary key default gen_random_uuid(),
  email text,
  raw_user_meta_data jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- Mirrors Supabase's auth.uid(): reads the `sub` claim from the request JWT
-- settings that PostgREST sets for each request.
create function auth.uid()
returns uuid
language sql
stable
as $$
  select coalesce(
    nullif(current_setting('request.jwt.claim.sub', true), ''),
    (nullif(current_setting('request.jwt.claims', true), '')::jsonb ->> 'sub')
  )::uuid
$$;

grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;

-- Session rows as Supabase Auth writes them. Only the columns that the
-- Stage 1 migration reads are modelled. ip is included so tests can prove it
-- is never returned to clients.
create table auth.sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  created_at timestamptz not null default now(),
  updated_at timestamp default now(),
  not_after timestamptz,
  user_agent text,
  ip inet
);
