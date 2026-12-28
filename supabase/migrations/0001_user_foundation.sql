-- ──────────────────────────────────────────────────────────────────────
-- Migration 0001 — User foundation
--
-- Establishes the account-level schema for Yep:
--   user_profiles       application-level profile for every auth user
--   user_preferences    personal preferences (theme, scheduling, a11y…)
--   user_subscriptions  billing entitlements (managed server-side only)
--   user_roles          platform roles (user / admin / support_agent)
--   user_activity_log   lightweight, append-only account activity
--
-- Design rules enforced here:
--   * Every row is owned by exactly one auth.users identity.
--   * RLS is the permission boundary; policies below are the ONLY way
--     anon/authenticated roles reach data.
--   * Privileged writes (roles, subscriptions, activity inserts) happen
--     through SECURITY DEFINER functions or the service-role connection
--     — never through ordinary client policies.
--   * Deleting an auth user cascades deliberately through the whole
--     account graph (no orphaned private data).
-- ──────────────────────────────────────────────────────────────────────

create extension if not exists pgcrypto;

-- ──────────────────────────────────────────────────────────────────────
-- Enumerated types
-- ──────────────────────────────────────────────────────────────────────

do $$
begin
  if not exists (select 1 from pg_type where typname = 'user_account_status') then
    create type user_account_status as enum ('active', 'suspended', 'deletion_requested', 'closed');
  end if;
  if not exists (select 1 from pg_type where typname = 'user_role') then
    create type user_role as enum ('user', 'admin', 'support_agent');
  end if;
  if not exists (select 1 from pg_type where typname = 'user_theme') then
    create type user_theme as enum ('system', 'light', 'dark');
  end if;
  if not exists (select 1 from pg_type where typname = 'subscription_status') then
    create type subscription_status as enum
      ('trialing', 'active', 'past_due', 'paused', 'cancelled', 'expired');
  end if;
  if not exists (select 1 from pg_type where typname = 'billing_interval') then
    create type billing_interval as enum ('monthly', 'yearly');
  end if;
end
$$;

-- ──────────────────────────────────────────────────────────────────────
-- Tables
-- ──────────────────────────────────────────────────────────────────────

-- A. user_profiles ─ application-level user information.
create table public.user_profiles (
  id                   uuid primary key references auth.users (id) on delete cascade,
  display_name         text check (char_length(display_name) <= 60),
  username             text check (username ~ '^[a-z0-9_]{3,30}$'),
  avatar_url           text,
  timezone             text not null default 'UTC',
  country              text check (char_length(country) = 2),
  preferred_language   text not null default 'en' check (char_length(preferred_language) between 2 and 8),
  account_status       user_account_status not null default 'active',
  onboarding_completed boolean not null default false,
  created_at           timestamptz not null default now(),
  updated_at           timestamptz not null default now(),
  constraint username_not_blank check (username is null or char_length(trim(username)) > 0)
);

comment on table public.user_profiles is
  'Application-level profile for each Supabase Auth user. Identity source of truth is auth.users; this table never stores credentials.';

-- B. user_preferences ─ personal application preferences.
create table public.user_preferences (
  user_id                   uuid primary key references public.user_profiles (id) on delete cascade,
  theme                     user_theme not null default 'system',
  scheduling_style          text check (char_length(scheduling_style) <= 60),
  reminder_settings         jsonb not null default '{}'::jsonb,
  weekly_review_day         smallint check (weekly_review_day between 0 and 6),
  reduced_motion            boolean not null default false,
  accessibility_preferences jsonb not null default '{}'::jsonb,
  created_at                timestamptz not null default now(),
  updated_at                timestamptz not null default now()
);

comment on table public.user_preferences is
  'One row per user. jsonb columns (reminder_settings, accessibility_preferences) are deliberately flexible so preferences can evolve without migrations.';

-- C. user_subscriptions ─ billing entitlements (Paystack lands later).
create table public.user_subscriptions (
  id                uuid primary key default gen_random_uuid(),
  user_id           uuid not null references public.user_profiles (id) on delete cascade,
  plan_id           text not null default 'free',
  status            subscription_status not null default 'active',
  billing_interval  billing_interval,
  provider          text,
  provider_reference text,
  starts_at         timestamptz not null default now(),
  renews_at         timestamptz,
  cancelled_at      timestamptz,
  created_at        timestamptz not null default now(),
  updated_at        timestamptz not null default now(),
  constraint provider_reference_required_check check (
    provider is null or (provider_reference is not null and char_length(provider) <= 40)
  )
);

comment on table public.user_subscriptions is
  'Billing state per user. Clients may read their own row; every write is reserved for trusted server-side operations (service role) so users can never alter their own entitlements.';

-- D. user_roles ─ secure role management.
create table public.user_roles (
  user_id    uuid not null references public.user_profiles (id) on delete cascade,
  role       user_role not null,
  granted_by uuid references auth.users (id) on delete set null,
  granted_at timestamptz not null default now(),
  primary key (user_id, role)
);

comment on table public.user_roles is
  'Role assignments. No client-facing write path exists: grants and revocations happen only through authorised administrative (service-role) operations. Every new account starts with the "user" role via trigger.';

-- E. user_activity_log ─ lightweight append-only account history.
create table public.user_activity_log (
  id             uuid primary key default gen_random_uuid(),
  user_id        uuid not null references public.user_profiles (id) on delete cascade,
  event_type     text not null,
  event_metadata jsonb not null default '{}'::jsonb,
  created_at     timestamptz not null default now(),
  constraint activity_event_type_check check (event_type in (
    'account_created',
    'email_verified',
    'login',
    'logout',
    'profile_updated',
    'password_reset_requested',
    'password_changed',
    'account_settings_changed'
  )),
  constraint activity_metadata_object_check check (jsonb_typeof(event_metadata) = 'object')
);

comment on table public.user_activity_log is
  'Append-only account-level activity. Never stores credentials, tokens or message bodies — only coarse event names and small metadata objects. Inserts flow exclusively through the log_user_activity() function or the service-role client.';

-- ──────────────────────────────────────────────────────────────────────
-- Indexes
-- ──────────────────────────────────────────────────────────────────────

create unique index user_profiles_username_lower_idx
  on public.user_profiles (lower(username))
  where username is not null;

create index user_subscriptions_user_id_idx
  on public.user_subscriptions (user_id);

-- At most one live subscription per user (history rows stay queryable).
create unique index user_subscriptions_one_live_idx
  on public.user_subscriptions (user_id)
  where status in ('trialing', 'active', 'past_due', 'paused');

create index user_roles_role_idx
  on public.user_roles (role);

create index user_activity_log_user_created_idx
  on public.user_activity_log (user_id, created_at desc);

-- ──────────────────────────────────────────────────────────────────────
-- updated_at maintenance
-- ──────────────────────────────────────────────────────────────────────

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create trigger user_profiles_set_updated_at
  before update on public.user_profiles
  for each row execute function public.set_updated_at();

create trigger user_preferences_set_updated_at
  before update on public.user_preferences
  for each row execute function public.set_updated_at();

create trigger user_subscriptions_set_updated_at
  before update on public.user_subscriptions
  for each row execute function public.set_updated_at();

-- ──────────────────────────────────────────────────────────────────────
-- New-account provisioning
-- Every new auth.users row receives a profile, default preferences and
-- the "user" role in one atomic step. No client code can skip or forge
-- this; it cannot create privileged roles.
-- ──────────────────────────────────────────────────────────────────────

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  requested_name text;
begin
  requested_name := nullif(trim(coalesce(new.raw_user_meta_data ->> 'display_name', '')), '');
  if char_length(requested_name) > 60 then
    requested_name := left(requested_name, 60);
  end if;

  insert into public.user_profiles (id, display_name)
  values (new.id, requested_name)
  on conflict (id) do nothing;

  insert into public.user_preferences (user_id)
  values (new.id)
  on conflict (user_id) do nothing;

  insert into public.user_roles (user_id, role)
  values (new.id, 'user')
  on conflict (user_id, role) do nothing;

  insert into public.user_activity_log (user_id, event_type, event_metadata)
  values (new.id, 'account_created', jsonb_build_object(
    'source', 'signup_trigger',
    'email_confirmed', new.email_confirmed_at is not null
  ));

  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ──────────────────────────────────────────────────────────────────────
-- Activity logging function
-- The authenticated identity comes from the JWT (auth.uid()), never
-- from a parameter, so a caller can only ever log events for itself.
-- Event types are constrained by the table check; here we also refuse
-- unauthenticated calls explicitly.
-- ──────────────────────────────────────────────────────────────────────

create or replace function public.log_user_activity(
  p_event_type text,
  p_metadata jsonb default '{}'::jsonb
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then
    raise exception 'log_user_activity requires an authenticated user'
      using errcode = '42501';
  end if;
  if jsonb_typeof(p_metadata) <> 'object' then
    raise exception 'event metadata must be a JSON object'
      using errcode = '22023';
  end if;

  insert into public.user_activity_log (user_id, event_type, event_metadata)
  values (caller, p_event_type, p_metadata);
end;
$$;

revoke all on function public.log_user_activity(text, jsonb) from public, anon;
grant execute on function public.log_user_activity(text, jsonb) to authenticated;

-- ──────────────────────────────────────────────────────────────────────
-- Row Level Security
--
-- Supabase default privileges grant ALL on public tables to anon and
-- authenticated, so every table starts with a hard REVOKE and earns
-- back only the access its policies define.
-- ──────────────────────────────────────────────────────────────────────

alter table public.user_profiles enable row level security;
alter table public.user_preferences enable row level security;
alter table public.user_subscriptions enable row level security;
alter table public.user_roles enable row level security;
alter table public.user_activity_log enable row level security;

-- Baseline: deny everything to the anonymous role.
revoke all on public.user_profiles from anon;
revoke all on public.user_preferences from anon;
revoke all on public.user_subscriptions from anon;
revoke all on public.user_roles from anon;
revoke all on public.user_activity_log from anon;

-- Take back the blanket ALL grant on authenticated, then re-grant
-- precisely what the policies below allow.
revoke all on public.user_profiles from authenticated;
revoke all on public.user_preferences from authenticated;
revoke all on public.user_subscriptions from authenticated;
revoke all on public.user_roles from authenticated;
revoke all on public.user_activity_log from authenticated;

-- user_profiles ────────────────────────────────────────────────────────
-- Users see their own profile, may create it (self-heal for accounts
-- provisioned before this trigger existed) and may update only the
-- personal fields. account_status, onboarding_completed and the audit
-- timestamps are NOT updateable through the client interface.
grant select on public.user_profiles to authenticated;
grant insert (id, display_name, username, avatar_url, timezone, country, preferred_language)
  on public.user_profiles to authenticated;
grant update (display_name, username, avatar_url, timezone, country, preferred_language)
  on public.user_profiles to authenticated;

create policy "profiles: select own"
  on public.user_profiles for select to authenticated
  using (id = auth.uid());

create policy "profiles: insert own"
  on public.user_profiles for insert to authenticated
  with check (id = auth.uid());

create policy "profiles: update own"
  on public.user_profiles for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

-- user_preferences ─────────────────────────────────────────────────────
grant select on public.user_preferences to authenticated;
grant insert (user_id) on public.user_preferences to authenticated;
grant update on public.user_preferences to authenticated;

create policy "preferences: select own"
  on public.user_preferences for select to authenticated
  using (user_id = auth.uid());

create policy "preferences: insert own"
  on public.user_preferences for insert to authenticated
  with check (user_id = auth.uid());

create policy "preferences: update own"
  on public.user_preferences for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- user_subscriptions ───────────────────────────────────────────────────
-- Read-only for the owning user; entitlement writes are service-role
-- only (no INSERT/UPDATE/DELETE grant, no write policies).
grant select on public.user_subscriptions to authenticated;

create policy "subscriptions: select own"
  on public.user_subscriptions for select to authenticated
  using (user_id = auth.uid());

-- user_roles ───────────────────────────────────────────────────────────
-- Users may read their own roles (to render admin/support surfaces
-- honestly) but there is no client write path at all: no grant, no
-- policy. Self-assignment of admin/support is structurally impossible.
grant select on public.user_roles to authenticated;

create policy "roles: select own"
  on public.user_roles for select to authenticated
  using (user_id = auth.uid());

-- user_activity_log ────────────────────────────────────────────────────
-- Append-only history: users read their own rows. Direct INSERT is not
-- granted (use log_user_activity(), which derives identity from the
-- JWT); UPDATE/DELETE have no grant and no policy.
grant select on public.user_activity_log to authenticated;

create policy "activity: select own"
  on public.user_activity_log for select to authenticated
  using (user_id = auth.uid());
