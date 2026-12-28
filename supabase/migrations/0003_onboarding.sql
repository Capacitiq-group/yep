-- ──────────────────────────────────────────────────────────────────────
-- Migration 0003 — Onboarding experience (Stage 05)
--
-- Adds persistent onboarding state for the Stage 05 multi-step
-- onboarding flow:
--
--   user_onboarding            one row per user: saved step, the
--                              answers collected along the way, and
--                              completion bookkeeping
--   complete_user_onboarding() SECURITY DEFINER function — the ONLY
--                              way `user_profiles.onboarding_completed`
--                              can be set, so completion remains a
--                              trusted server-side decision
--
-- Design rules (continuing migration 0001):
--   * Every row is owned by exactly one auth.users identity and
--     cascades on account deletion.
--   * RLS is the permission boundary; policies are the ONLY route in.
--   * The client may save its own step answers and current step, but
--     `completed_at` is server-set through the RPC only — a client can
--     never mark itself as onboarded by writing rows directly.
--   * Choice values are closed sets: constrained in the database as
--     the final backstop behind the shared Zod schemas
--     (src/lib/validation/onboarding.ts).
-- ──────────────────────────────────────────────────────────────────────

-- ──────────────────────────────────────────────────────────────────────
-- Table
-- ──────────────────────────────────────────────────────────────────────

create table public.user_onboarding (
  user_id             uuid primary key references public.user_profiles (id) on delete cascade,
  current_step        smallint not null default 1 check (current_step between 1 and 7),
  occupation_status   text,
  life_categories     text[] not null default '{}'::text[],
  joining_reasons     text[] not null default '{}'::text[],
  joining_notes       text,
  planning_frequency  text,
  planning_style      text,
  reminder_preference text,
  starting_path       text,
  completed_at        timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now(),

  -- Closed value sets. NULL means "not answered yet" — every choice in
  -- the wizard is optional, so absence is always valid.
  constraint user_onboarding_occupation_check check (
    occupation_status is null or occupation_status in (
      'student', 'employed', 'self_employed', 'business_owner',
      'between_opportunities', 'other', 'prefer_not_to_say'
    )
  ),
  constraint user_onboarding_life_categories_check check (
    life_categories <@ array[
      'money_finance', 'education_learning', 'business_career',
      'personal_development', 'life_events', 'wellbeing_relationships'
    ]::text[]
  ),
  constraint user_onboarding_joining_reasons_check check (
    joining_reasons <@ array[
      'get_organised', 'achieve_goals', 'manage_money',
      'education_career', 'better_routines', 'life_milestone',
      'understand_progress', 'still_figuring_out'
    ]::text[]
  ),
  constraint user_onboarding_joining_notes_check check (
    joining_notes is null or char_length(joining_notes) <= 500
  ),
  constraint user_onboarding_planning_frequency_check check (
    planning_frequency is null or planning_frequency in (
      'daily', 'weekly', 'monthly', 'flexible'
    )
  ),
  constraint user_onboarding_planning_style_check check (
    planning_style is null or planning_style in (
      'structured', 'simple', 'custom'
    )
  ),
  constraint user_onboarding_reminder_preference_check check (
    reminder_preference is null or reminder_preference in (
      'regular', 'important_only', 'none'
    )
  ),
  constraint user_onboarding_starting_path_check check (
    starting_path is null or starting_path in (
      'explore', 'template', 'custom'
    )
  )
);

comment on table public.user_onboarding is
  'Persistent onboarding state per user (Stage 05). Answers are saved as the user moves between steps so progress survives refreshes, sign-outs and abandoned sessions. `completed_at` is written only by complete_user_onboarding(); `user_profiles.onboarding_completed` mirrors it for fast gate checks.';

-- Keep updated_at fresh, same as the Stage 02 tables.
create trigger user_onboarding_set_updated_at
  before update on public.user_onboarding
  for each row execute function public.set_updated_at();

-- ──────────────────────────────────────────────────────────────────────
-- Completion function
--
-- SECURITY DEFINER on purpose: `user_profiles.onboarding_completed`
-- has deliberately NO client update grant (migration 0001), so the
-- RPC is the single trusted write path. Identity comes from the JWT
-- (auth.uid()) — never from a parameter — so a caller can only ever
-- complete its own onboarding. Idempotent: repeated calls keep the
-- original completion timestamp and simply succeed.
-- ──────────────────────────────────────────────────────────────────────

create or replace function public.complete_user_onboarding()
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  caller uuid := auth.uid();
begin
  if caller is null then
    raise exception 'complete_user_onboarding requires an authenticated user'
      using errcode = '42501';
  end if;

  insert into public.user_onboarding (user_id, completed_at)
  values (caller, now())
  on conflict (user_id) do update
    set completed_at = coalesce(public.user_onboarding.completed_at, now());

  update public.user_profiles
    set onboarding_completed = true
    where id = caller;
end;
$$;

revoke all on function public.complete_user_onboarding() from public, anon;
grant execute on function public.complete_user_onboarding() to authenticated;

-- ──────────────────────────────────────────────────────────────────────
-- Row Level Security
-- ──────────────────────────────────────────────────────────────────────

alter table public.user_onboarding enable row level security;

-- Blanket privileges off, then earn back exactly what the UI needs.
revoke all on public.user_onboarding from anon;
revoke all on public.user_onboarding from authenticated;

-- The client may save its own answers and move its own step pointer,
-- but `completed_at` is NOT in the column grants: only the RPC above
-- can set it, so completion stays a server-side decision.
grant select on public.user_onboarding to authenticated;
grant insert (user_id, current_step, occupation_status, life_categories,
              joining_reasons, joining_notes, planning_frequency,
              planning_style, reminder_preference, starting_path)
  on public.user_onboarding to authenticated;
grant update (current_step, occupation_status, life_categories,
              joining_reasons, joining_notes, planning_frequency,
              planning_style, reminder_preference, starting_path)
  on public.user_onboarding to authenticated;

create policy "onboarding: select own"
  on public.user_onboarding for select to authenticated
  using (user_id = auth.uid());

create policy "onboarding: insert own"
  on public.user_onboarding for insert to authenticated
  with check (user_id = auth.uid());

create policy "onboarding: update own"
  on public.user_onboarding for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
