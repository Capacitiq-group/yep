-- ──────────────────────────────────────────────────────────────────────
-- Migration 0005 — Season & Planning Engine (Stage 07)
--
-- The relational core of Yep's product promise: "When life changes,
-- your plan changes with it."
--
--   seasons              a flexible planning & progress period (~90
--                        days is a suggestion, never a requirement)
--   season_milestones    meaningful stages towards the outcome
--   season_activities    concrete actions; may attach to a milestone
--                        or stand alone
--   activity_outcomes    honest completion records (done / couldn't /
--                        done differently / partial progress)
--   activity_waiting_on  the Waiting Room: external dependencies
--   season_changes       Plot Twists + confirmed plan adjustments
--   daily_scenes         the Daily Scene: focus note + reflection
--   weekly_reviews       the Weekly Episode Review (one per week)
--   timeline_events      the Timeline of Proof (append-only story)
--
-- Stage 06 handoff: `mark_template_selection_converted()` is the ONLY
-- writer of `user_template_selections.status` — a SECURITY DEFINER
-- function that stamps identity from the JWT, so a personalised
-- selection can be marked "converted" exactly when a real Season is
-- created from it, and never through raw client writes.
--
-- Design rules (continuing migrations 0001–0004):
--   * Every row is owned by exactly one auth.users identity and
--     cascades on account deletion.
--   * RLS is the permission boundary; policies are the ONLY route in;
--     blanket grants are revoked first.
--   * Identity comes from auth.uid() — never from client data.
--   * History is preserved: deleting a milestone keeps its activities
--     (milestone_id → NULL); deleting a season keeps its timeline
--     events (season_id → NULL); lifecycle transitions never destroy
--     records.
--   * Value sets are constrained in the database as the backstop
--     behind the shared Zod schemas (src/lib/validation/seasons.ts).
--
-- Rollback (documented, not automated): every object below is additive
-- and depends only on tables from migrations 0001/0004 —
--   drop function public.mark_template_selection_converted(uuid);
--   drop table public.timeline_events;
--   drop table public.weekly_reviews;
--   drop table public.daily_scenes;
--   drop table public.season_changes;
--   drop table public.activity_waiting_on;
--   drop table public.activity_outcomes;
--   drop table public.season_activities;
--   drop table public.season_milestones;
--   drop table public.seasons;
--   drop type season_change_kind; drop type waiting_status;
--   drop type activity_outcome; drop type activity_priority;
--   drop type activity_status; drop type milestone_status;
--   drop type season_category; drop type season_status;
-- ──────────────────────────────────────────────────────────────────────

-- ──────────────────────────────────────────────────────────────────────
-- Enumerated types
-- ──────────────────────────────────────────────────────────────────────

do $$
begin
  if not exists (select 1 from pg_type where typname = 'season_status') then
    create type season_status as enum (
      'draft', 'active', 'paused', 'waiting', 'completed', 'archived', 'abandoned'
    );
  end if;
  if not exists (select 1 from pg_type where typname = 'season_category') then
    create type season_category as enum (
      'money_finance', 'education_learning', 'business_career',
      'personal_development', 'life_events', 'wellbeing_relationships',
      'custom'
    );
  end if;
  if not exists (select 1 from pg_type where typname = 'milestone_status') then
    create type milestone_status as enum ('active', 'completed');
  end if;
  if not exists (select 1 from pg_type where typname = 'activity_status') then
    create type activity_status as enum ('todo', 'done', 'paused', 'waiting', 'cancelled');
  end if;
  if not exists (select 1 from pg_type where typname = 'activity_priority') then
    create type activity_priority as enum ('low', 'normal', 'high');
  end if;
  if not exists (select 1 from pg_type where typname = 'activity_outcome') then
    create type activity_outcome as enum ('done', 'couldnt', 'done_differently', 'partial');
  end if;
  if not exists (select 1 from pg_type where typname = 'waiting_status') then
    create type waiting_status as enum ('waiting', 'resolved');
  end if;
  if not exists (select 1 from pg_type where typname = 'season_change_kind') then
    create type season_change_kind as enum ('plot_twist', 'adjustment');
  end if;
end
$$;

-- ──────────────────────────────────────────────────────────────────────
-- seasons
-- ──────────────────────────────────────────────────────────────────────

create table public.seasons (
  id                    uuid primary key default gen_random_uuid(),
  user_id               uuid not null references public.user_profiles (id) on delete cascade,
  title                 text not null check (char_length(title) between 1 and 160),
  description           text check (description is null or char_length(description) <= 2000),
  outcome               text check (outcome is null or char_length(outcome) <= 2000),
  category              season_category not null default 'custom',
  custom_category       text check (custom_category is null or char_length(trim(custom_category)) between 1 and 60),
  start_date            date not null default current_date,
  target_date           date check (target_date is null or target_date >= start_date),
  review_date           date check (review_date is null or review_date >= start_date),
  status                season_status not null default 'draft',
  -- Template provenance: the catalogue slug (seed data, no FK) and the
  -- personalised selection this Season was created from (0004 table).
  template_id           text check (template_id is null or template_id ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  template_selection_id uuid references public.user_template_selections (id) on delete set null,
  completed_at          timestamptz,
  -- Duplicate-submission guard: the creation form generates one UUID per
  -- submission; a retry with the same key returns the original Season.
  submission_key        uuid,
  created_at            timestamptz not null default now(),
  updated_at            timestamptz not null default now(),
  constraint seasons_custom_category_required check (
    category <> 'custom' or (
      custom_category is not null and char_length(trim(custom_category)) between 1 and 60
    )
  ),
  constraint seasons_dates_sane check (target_date is null or target_date >= start_date)
);

comment on table public.seasons is
  'A flexible planning and progress period (Stage 07). Not a mandatory 90-day challenge: target_date is optional, and the lifecycle (draft/active/paused/waiting/completed/archived/abandoned) adapts to real life. A Season passing its target date is never treated as a failure — records are never erased for it.';

comment on column public.seasons.submission_key is
  'Client-generated UUID per creation attempt; the partial unique index below makes retrying or refreshing a submission return the original Season instead of duplicating it.';

create index seasons_user_status_idx on public.seasons (user_id, status);
create index seasons_user_created_idx on public.seasons (user_id, created_at desc);
create index seasons_template_idx on public.seasons (template_id);

create unique index seasons_one_per_submission_idx
  on public.seasons (user_id, submission_key)
  where submission_key is not null;

create trigger seasons_set_updated_at
  before update on public.seasons
  for each row execute function public.set_updated_at();

-- ──────────────────────────────────────────────────────────────────────
-- season_milestones
-- ──────────────────────────────────────────────────────────────────────

create table public.season_milestones (
  id           uuid primary key default gen_random_uuid(),
  season_id    uuid not null references public.seasons (id) on delete cascade,
  user_id      uuid not null references public.user_profiles (id) on delete cascade,
  title        text not null check (char_length(title) between 1 and 200),
  description  text check (description is null or char_length(description) <= 1000),
  target_date  date,
  position     integer not null default 0 check (position >= 0),
  status       milestone_status not null default 'active',
  completed_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

comment on table public.season_milestones is
  'Meaningful stages towards a Season outcome. Deleting a milestone does NOT delete its activities: season_activities.milestone_id is ON DELETE SET NULL, so the user''s recorded work survives. Reopening a completed milestone resets status to ''active''; the original completion stays in timeline_events.';

create index season_milestones_season_position_idx
  on public.season_milestones (season_id, position);
create index season_milestones_user_idx on public.season_milestones (user_id);

create trigger season_milestones_set_updated_at
  before update on public.season_milestones
  for each row execute function public.set_updated_at();

-- ──────────────────────────────────────────────────────────────────────
-- season_activities
-- ──────────────────────────────────────────────────────────────────────

create table public.season_activities (
  id                  uuid primary key default gen_random_uuid(),
  season_id           uuid not null references public.seasons (id) on delete cascade,
  milestone_id        uuid references public.season_milestones (id) on delete set null,
  parent_activity_id  uuid references public.season_activities (id) on delete set null,
  user_id             uuid not null references public.user_profiles (id) on delete cascade,
  title               text not null check (char_length(title) between 1 and 200),
  description         text check (description is null or char_length(description) <= 1000),
  due_date            date,
  estimated_minutes   integer check (estimated_minutes is null or estimated_minutes between 1 and 600),
  priority            activity_priority not null default 'normal',
  status              activity_status not null default 'todo',
  position            integer not null default 0 check (position >= 0),
  completed_at        timestamptz,
  created_at          timestamptz not null default now(),
  updated_at          timestamptz not null default now()
);

comment on table public.season_activities is
  'Concrete actions the user can take. status=''waiting'' marks the Waiting Room (external dependency — see activity_waiting_on); waiting activities are never counted as overdue. parent_activity_id links a Detour (a deliberately smaller next step) to the bigger activity it came from. milestone_id is nullable so a Season can run on activities alone, and deleting a milestone never destroys activity history.';

create index season_activities_season_idx on public.season_activities (season_id);
create index season_activities_milestone_idx on public.season_activities (milestone_id);
create index season_activities_user_status_idx on public.season_activities (user_id, status);
create index season_activities_user_due_idx on public.season_activities (user_id, due_date);
create index season_activities_parent_idx on public.season_activities (parent_activity_id);

create trigger season_activities_set_updated_at
  before update on public.season_activities
  for each row execute function public.set_updated_at();

-- ──────────────────────────────────────────────────────────────────────
-- activity_outcomes — honest completion records (append-only)
-- ──────────────────────────────────────────────────────────────────────

create table public.activity_outcomes (
  id           uuid primary key default gen_random_uuid(),
  activity_id  uuid not null references public.season_activities (id) on delete cascade,
  user_id      uuid not null references public.user_profiles (id) on delete cascade,
  outcome      activity_outcome not null,
  note         text check (note is null or char_length(note) <= 2000),
  achieved     text check (achieved is null or char_length(achieved) <= 1000),
  remaining    text check (remaining is null or char_length(remaining) <= 1000),
  scene_date   date not null default current_date,
  recorded_at  timestamptz not null default now(),
  constraint activity_outcomes_partial_needs_content check (
    outcome <> 'partial' or achieved is not null or remaining is not null or note is not null
  )
);

comment on table public.activity_outcomes is
  'Append-only record of what ACTUALLY happened with an activity (Stage 07). done and done_differently close the activity; couldn''t and partial keep it open, honestly. No outcome is ever written automatically — opening an activity does nothing; only the user records an outcome.';

create index activity_outcomes_activity_idx on public.activity_outcomes (activity_id);
create index activity_outcomes_user_recorded_idx on public.activity_outcomes (user_id, recorded_at desc);
create index activity_outcomes_user_scene_idx on public.activity_outcomes (user_id, scene_date);

-- ──────────────────────────────────────────────────────────────────────
-- activity_waiting_on — the Waiting Room
-- ──────────────────────────────────────────────────────────────────────

create table public.activity_waiting_on (
  id                 uuid primary key default gen_random_uuid(),
  activity_id        uuid not null references public.season_activities (id) on delete cascade,
  user_id            uuid not null references public.user_profiles (id) on delete cascade,
  reason             text not null check (char_length(reason) between 1 and 500),
  involved           text check (involved is null or char_length(involved) <= 120),
  expected_follow_up date,
  status             waiting_status not null default 'waiting',
  created_at         timestamptz not null default now(),
  updated_at         timestamptz not null default now()
);

comment on table public.activity_waiting_on is
  'The Waiting Room (Stage 07): what an activity is waiting on — a response, documents, payment, approval, another person. Waiting activities are excluded from overdue nagging; resolving returns the activity to ''todo''. One active waiting record per activity (partial unique index).';

create unique index activity_waiting_on_one_active_idx
  on public.activity_waiting_on (activity_id)
  where status = 'waiting';
create index activity_waiting_on_user_status_idx
  on public.activity_waiting_on (user_id, status);

create trigger activity_waiting_on_set_updated_at
  before update on public.activity_waiting_on
  for each row execute function public.set_updated_at();

-- ──────────────────────────────────────────────────────────────────────
-- season_changes — Plot Twists & confirmed plan adjustments
-- ──────────────────────────────────────────────────────────────────────

create table public.season_changes (
  id          uuid primary key default gen_random_uuid(),
  season_id   uuid not null references public.seasons (id) on delete cascade,
  user_id     uuid not null references public.user_profiles (id) on delete cascade,
  kind        season_change_kind not null,
  summary     text not null check (char_length(summary) between 1 and 2000),
  adjustments jsonb not null default '{}'::jsonb,
  created_at  timestamptz not null default now(),
  constraint season_changes_metadata_object_check check (jsonb_typeof(adjustments) = 'object')
);

comment on table public.season_changes is
  'Append-only record of significant change (Stage 07). kind=''plot_twist'' stores what changed in the user''s words; the confirmed adjustment workflow stores its per-item dispositions (kept/postponed/dropped) in adjustments. The system NEVER rewrites a plan without explicit user confirmation.';

create index season_changes_season_idx on public.season_changes (season_id, created_at desc);
create index season_changes_user_idx on public.season_changes (user_id, created_at desc);

-- ──────────────────────────────────────────────────────────────────────
-- daily_scenes — the Daily Scene (a Day is a Scene)
-- ──────────────────────────────────────────────────────────────────────

create table public.daily_scenes (
  user_id    uuid not null references public.user_profiles (id) on delete cascade,
  scene_date date not null default current_date,
  focus      text check (focus is null or char_length(focus) <= 1000),
  reflection text check (reflection is null or char_length(reflection) <= 1000),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, scene_date)
);

comment on table public.daily_scenes is
  'One row per Scene (day): what matters today + a short reflection. No streaks, no obligations — an empty day is a fine day.';

create trigger daily_scenes_set_updated_at
  before update on public.daily_scenes
  for each row execute function public.set_updated_at();

-- ──────────────────────────────────────────────────────────────────────
-- weekly_reviews — the Weekly Episode Review (a Week is an Episode)
-- ──────────────────────────────────────────────────────────────────────

create table public.weekly_reviews (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references public.user_profiles (id) on delete cascade,
  week_start   date not null,
  learned      text check (learned is null or char_length(learned) <= 2000),
  focus_next   text check (focus_next is null or char_length(focus_next) <= 2000),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now(),
  unique (user_id, week_start)
);

comment on table public.weekly_reviews is
  'The Weekly Episode Review: the user''s own reflections alongside honest, record-derived stats. Stats are computed from real activity_outcomes — never fabricated. One review per user per week (upsert).';

create trigger weekly_reviews_set_updated_at
  before update on public.weekly_reviews
  for each row execute function public.set_updated_at();

-- ──────────────────────────────────────────────────────────────────────
-- timeline_events — the Timeline of Proof (append-only)
-- ──────────────────────────────────────────────────────────────────────

create table public.timeline_events (
  id          uuid primary key default gen_random_uuid(),
  user_id     uuid not null references public.user_profiles (id) on delete cascade,
  season_id   uuid references public.seasons (id) on delete set null,
  event_type  text not null,
  metadata    jsonb not null default '{}'::jsonb,
  occurred_at timestamptz not null default now(),
  created_at  timestamptz not null default now(),
  constraint timeline_events_type_check check (event_type in (
    'season_created',
    'milestone_completed',
    'activity_completed',
    'partial_progress',
    'season_paused',
    'season_resumed',
    'season_completed',
    'season_reopened',
    'season_abandoned',
    'plan_adjusted',
    'weekly_review_saved'
  )),
  constraint timeline_events_metadata_object_check check (jsonb_typeof(metadata) = 'object')
);

comment on table public.timeline_events is
  'The Timeline of Proof (Stage 07): an append-only, user-private record of meaningful moments — seasons started, milestones reached, activities completed, partial progress, pauses, resumptions, completions, plan adjustments and saved reviews. Deleting a Season keeps its events (season_id → NULL; titles live in metadata). Private to the owning user by RLS.';

create index timeline_events_user_occurred_idx on public.timeline_events (user_id, occurred_at desc);
create index timeline_events_season_idx on public.timeline_events (season_id);

-- ──────────────────────────────────────────────────────────────────────
-- Stage 06 handoff: mark a personalised selection as converted.
-- The ONLY writer of user_template_selections.status — identity from
-- the JWT, exactly like complete_user_onboarding(). No column grants
-- are added: the client write path stays closed.
-- ──────────────────────────────────────────────────────────────────────

create or replace function public.mark_template_selection_converted(
  p_selection_id uuid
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
    raise exception 'mark_template_selection_converted requires an authenticated user'
      using errcode = '42501';
  end if;

  update public.user_template_selections
     set status = 'converted',
         updated_at = now()
   where id = p_selection_id
     and user_id = caller;
end;
$$;

revoke all on function public.mark_template_selection_converted(uuid) from public, anon;
grant execute on function public.mark_template_selection_converted(uuid) to authenticated;

comment on function public.mark_template_selection_converted(uuid) is
  'Stage 06→07 handoff: flips a personalised template selection to ''converted'' once a real Season has been created from it. SECURITY DEFINER with JWT identity — the caller can only ever convert their own selection; the shared template catalogue is untouched.';

-- ──────────────────────────────────────────────────────────────────────
-- Row Level Security
-- ──────────────────────────────────────────────────────────────────────

alter table public.seasons enable row level security;
alter table public.season_milestones enable row level security;
alter table public.season_activities enable row level security;
alter table public.activity_outcomes enable row level security;
alter table public.activity_waiting_on enable row level security;
alter table public.season_changes enable row level security;
alter table public.daily_scenes enable row level security;
alter table public.weekly_reviews enable row level security;
alter table public.timeline_events enable row level security;

-- Blanket privileges off, then earn back exactly what the UI needs.
revoke all on public.seasons from anon;
revoke all on public.seasons from authenticated;
revoke all on public.season_milestones from anon;
revoke all on public.season_milestones from authenticated;
revoke all on public.season_activities from anon;
revoke all on public.season_activities from authenticated;
revoke all on public.activity_outcomes from anon;
revoke all on public.activity_outcomes from authenticated;
revoke all on public.activity_waiting_on from anon;
revoke all on public.activity_waiting_on from authenticated;
revoke all on public.season_changes from anon;
revoke all on public.season_changes from authenticated;
revoke all on public.daily_scenes from anon;
revoke all on public.daily_scenes from authenticated;
revoke all on public.weekly_reviews from anon;
revoke all on public.weekly_reviews from authenticated;
revoke all on public.timeline_events from anon;
revoke all on public.timeline_events from authenticated;

-- seasons ──────────────────────────────────────────────────────────────
grant select on public.seasons to authenticated;
grant insert (user_id, title, description, outcome, category, custom_category,
              start_date, target_date, review_date, status, template_id,
              template_selection_id, submission_key)
  on public.seasons to authenticated;
grant update on public.seasons to authenticated;
grant delete on public.seasons to authenticated;

create policy "seasons: select own"
  on public.seasons for select to authenticated
  using (user_id = auth.uid());

create policy "seasons: insert own"
  on public.seasons for insert to authenticated
  with check (user_id = auth.uid());

create policy "seasons: update own"
  on public.seasons for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "seasons: delete own"
  on public.seasons for delete to authenticated
  using (user_id = auth.uid());

-- season_milestones ────────────────────────────────────────────────────
grant select on public.season_milestones to authenticated;
grant insert (season_id, user_id, title, description, target_date, position, status)
  on public.season_milestones to authenticated;
grant update on public.season_milestones to authenticated;
grant delete on public.season_milestones to authenticated;

create policy "milestones: select own"
  on public.season_milestones for select to authenticated
  using (user_id = auth.uid());

create policy "milestones: insert own"
  on public.season_milestones for insert to authenticated
  with check (user_id = auth.uid());

create policy "milestones: update own"
  on public.season_milestones for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "milestones: delete own"
  on public.season_milestones for delete to authenticated
  using (user_id = auth.uid());

-- season_activities ────────────────────────────────────────────────────
grant select on public.season_activities to authenticated;
grant insert (season_id, milestone_id, parent_activity_id, user_id, title,
              description, due_date, estimated_minutes, priority, status, position)
  on public.season_activities to authenticated;
grant update on public.season_activities to authenticated;
grant delete on public.season_activities to authenticated;

create policy "activities: select own"
  on public.season_activities for select to authenticated
  using (user_id = auth.uid());

create policy "activities: insert own"
  on public.season_activities for insert to authenticated
  with check (user_id = auth.uid());

create policy "activities: update own"
  on public.season_activities for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

create policy "activities: delete own"
  on public.season_activities for delete to authenticated
  using (user_id = auth.uid());

-- activity_outcomes ─ append-only for clients: insert + select only ────
grant select on public.activity_outcomes to authenticated;
grant insert (activity_id, user_id, outcome, note, achieved, remaining, scene_date)
  on public.activity_outcomes to authenticated;

create policy "outcomes: select own"
  on public.activity_outcomes for select to authenticated
  using (user_id = auth.uid());

create policy "outcomes: insert own"
  on public.activity_outcomes for insert to authenticated
  with check (user_id = auth.uid());

-- No update/delete grants or policies: recorded outcomes are history.

-- activity_waiting_on ─────────────────────────────────────────────────
grant select on public.activity_waiting_on to authenticated;
grant insert (activity_id, user_id, reason, involved, expected_follow_up, status)
  on public.activity_waiting_on to authenticated;
grant update on public.activity_waiting_on to authenticated;

create policy "waiting: select own"
  on public.activity_waiting_on for select to authenticated
  using (user_id = auth.uid());

create policy "waiting: insert own"
  on public.activity_waiting_on for insert to authenticated
  with check (user_id = auth.uid());

create policy "waiting: update own"
  on public.activity_waiting_on for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- No delete: resolved waiting records remain part of the history.

-- season_changes ─ append-only history ────────────────────────────────
grant select on public.season_changes to authenticated;
grant insert (season_id, user_id, kind, summary, adjustments)
  on public.season_changes to authenticated;

create policy "season_changes: select own"
  on public.season_changes for select to authenticated
  using (user_id = auth.uid());

create policy "season_changes: insert own"
  on public.season_changes for insert to authenticated
  with check (user_id = auth.uid());

-- No update/delete grants or policies: the history of change is kept.

-- daily_scenes ────────────────────────────────────────────────────────
grant select on public.daily_scenes to authenticated;
grant insert (user_id, scene_date, focus, reflection) on public.daily_scenes to authenticated;
grant update on public.daily_scenes to authenticated;

create policy "scenes: select own"
  on public.daily_scenes for select to authenticated
  using (user_id = auth.uid());

create policy "scenes: insert own"
  on public.daily_scenes for insert to authenticated
  with check (user_id = auth.uid());

create policy "scenes: update own"
  on public.daily_scenes for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- weekly_reviews ──────────────────────────────────────────────────────
grant select on public.weekly_reviews to authenticated;
grant insert (user_id, week_start, learned, focus_next) on public.weekly_reviews to authenticated;
grant update on public.weekly_reviews to authenticated;

create policy "reviews: select own"
  on public.weekly_reviews for select to authenticated
  using (user_id = auth.uid());

create policy "reviews: insert own"
  on public.weekly_reviews for insert to authenticated
  with check (user_id = auth.uid());

create policy "reviews: update own"
  on public.weekly_reviews for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());

-- timeline_events ─ append-only proof ─────────────────────────────────
grant select on public.timeline_events to authenticated;
grant insert (user_id, season_id, event_type, metadata, occurred_at)
  on public.timeline_events to authenticated;

create policy "timeline: select own"
  on public.timeline_events for select to authenticated
  using (user_id = auth.uid());

create policy "timeline: insert own"
  on public.timeline_events for insert to authenticated
  with check (user_id = auth.uid());

-- No update/delete grants or policies: proof is preserved.
