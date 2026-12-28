-- ──────────────────────────────────────────────────────────────────────
-- Migration 0004 — Template Library (Stage 06)
--
-- Adds the two user-owned tables the Template Library needs. Template
-- DEFINITIONS are curated seed data in the repository
-- (src/features/templates/data) — deliberately NOT database rows: they
-- are version-controlled with the product, have no client write path,
-- and need no CMS.
--
--   template_favourites       one row per (user, template): templates
--                             a user starred. Synced across sessions
--                             and devices by nature of being server
--                             data.
--   user_template_selections  a personalised COPY of a template the
--                             user chose to use — name, outcome,
--                             rhythm, target date and the milestone/
--                             activity ids they kept. This is the
--                             honest Stage 07 handoff: the plan-
--                             building engine will convert selections
--                             into real plans (status → 'converted')
--                             without ever mutating the shared
--                             catalogue.
--
-- Design rules (continuing migrations 0001–0003):
--   * Every row is owned by exactly one auth.users identity and
--     cascades on account deletion.
--   * RLS is the permission boundary; policies are the ONLY route in.
--   * Identity comes from auth.uid() — never from client data.
--   * Value sets are constrained in the database as the backstop
--     behind the shared Zod schemas (src/lib/validation/templates.ts).
--
-- Rollback (documented, not automated): both tables are additive and
-- carry no dependencies on earlier tables beyond user_profiles —
--   drop table public.user_template_selections;
--   drop table public.template_favourites;
-- ──────────────────────────────────────────────────────────────────────

-- ──────────────────────────────────────────────────────────────────────
-- template_favourites
-- ──────────────────────────────────────────────────────────────────────

create table public.template_favourites (
  user_id     uuid not null references public.user_profiles (id) on delete cascade,
  template_id text not null check (template_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
                                    and char_length(template_id) <= 80),
  created_at  timestamptz not null default now(),
  primary key (user_id, template_id)
);

comment on table public.template_favourites is
  'Templates a user starred (Stage 06). The composite primary key makes favourites idempotent per user and template; template_id references version-controlled seed data (src/features/templates/data/templates.ts), not a database row, so there is no FK — existence is validated by the service layer against the catalogue.';

create index template_favourites_template_idx
  on public.template_favourites (template_id);

-- ──────────────────────────────────────────────────────────────────────
-- user_template_selections
-- ──────────────────────────────────────────────────────────────────────

create table public.user_template_selections (
  id                      uuid primary key default gen_random_uuid(),
  user_id                 uuid not null references public.user_profiles (id) on delete cascade,
  template_id             text not null check (template_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'
                                                     and char_length(template_id) <= 80),
  template_name_snapshot  text not null check (char_length(template_name_snapshot) between 1 and 200),
  plan_name               text not null check (char_length(plan_name) between 1 and 160),
  desired_outcome         text check (desired_outcome is null or char_length(desired_outcome) <= 2000),
  planning_frequency      text check (planning_frequency is null or planning_frequency in (
                            'daily', 'weekly', 'monthly', 'flexible'
                          )),
  target_date             date check (target_date is null or target_date >= '2000-01-01'::date),
  milestones              text[] not null default '{}'::text[],
  activities              text[] not null default '{}'::text[],
  status                  text not null default 'selected' check (status in (
                            'selected', 'converted', 'dismissed'
                          )),
  created_at              timestamptz not null default now(),
  updated_at              timestamptz not null default now()
);

comment on table public.user_template_selections is
  'Personalised copies of templates a user chose to use (Stage 06). Each row is a SNAPSHOT: plan name, outcome, rhythm, target date and the milestone/activity ids the user kept, plus the template name at selection time. The shared catalogue is never modified through user actions. status starts as ''selected''; Stage 07''s plan-building engine will flip it to ''converted'' when a real plan is created, or ''dismissed'' if the user changes their mind.';

comment on constraint user_template_selections_status_check on public.user_template_selections is
  'Closed lifecycle: selected (saved by Stage 06), converted (a plan was built from it — Stage 07), dismissed (user dropped it).';

create index user_template_selections_user_idx
  on public.user_template_selections (user_id);
create index user_template_selections_template_idx
  on public.user_template_selections (template_id);

-- Keep updated_at fresh, same as the Stage 02 tables.
create trigger user_template_selections_set_updated_at
  before update on public.user_template_selections
  for each row execute function public.set_updated_at();

-- ──────────────────────────────────────────────────────────────────────
-- Row Level Security
-- ──────────────────────────────────────────────────────────────────────

alter table public.template_favourites enable row level security;
alter table public.user_template_selections enable row level security;

-- Blanket privileges off, then earn back exactly what the UI needs.
revoke all on public.template_favourites from anon;
revoke all on public.template_favourites from authenticated;
revoke all on public.user_template_selections from anon;
revoke all on public.user_template_selections from authenticated;

-- Favourites: select, insert, delete own rows. No update — a favourite
-- exists or it doesn't.
grant select on public.template_favourites to authenticated;
grant insert (user_id, template_id) on public.template_favourites to authenticated;
grant delete on public.template_favourites to authenticated;

create policy "favourites: select own"
  on public.template_favourites for select to authenticated
  using (user_id = auth.uid());

create policy "favourites: insert own"
  on public.template_favourites for insert to authenticated
  with check (user_id = auth.uid());

create policy "favourites: delete own"
  on public.template_favourites for delete to authenticated
  using (user_id = auth.uid());

-- Selections: select and insert own rows. No update and no delete
-- grant yet: the lifecycle transition ('selected' → 'converted') will
-- be a server-side decision made by the Stage 07 plan engine, exactly
-- like onboarding completion is decided by complete_user_onboarding().
grant select on public.user_template_selections to authenticated;
grant insert (user_id, template_id, template_name_snapshot, plan_name,
              desired_outcome, planning_frequency, target_date,
              milestones, activities)
  on public.user_template_selections to authenticated;

create policy "selections: select own"
  on public.user_template_selections for select to authenticated
  using (user_id = auth.uid());

create policy "selections: insert own"
  on public.user_template_selections for insert to authenticated
  with check (user_id = auth.uid());
