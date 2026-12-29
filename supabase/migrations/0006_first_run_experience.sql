-- ──────────────────────────────────────────────────────────────────────
-- Migration 0006 — First-run experience & Season activation (Stage 08)
--
-- Connects onboarding, the first Season and Now Playing into one
-- journey:
--
--   1. user_onboarding gains the optional "first focus" answers
--      (first_focus_title / first_focus_outcome) collected by the new
--      step 6, and current_step widens from 1–7 to 1–8.
--   2. create_season_with_content() — a single SECURITY DEFINER RPC
--      that creates a Season, its milestones and its activities, and
--      flips the Stage 06 template selection to 'converted' inside ONE
--      transaction. Partial failure is now impossible: either every
--      record is saved or none of them are (Stage 07 wrote the same
--      records as separate calls, so a mid-flow failure could leave a
--      half-built Season).
--   3. seasons_one_conversion_per_selection_idx — a partial unique
--      index that makes "one template selection → one Season" a
--      database-level guarantee, closing the Stage 07 gap where a
--      failed conversion RPC allowed a second Season from the same
--      selection.
--
-- Design rules (continuing migrations 0001–0005):
--   * Identity always comes from auth.uid() — never from a parameter.
--   * Every written row is stamped with the caller's user id; the
--     selection ownership is verified before any write.
--   * Existing data is never destroyed: duplicate selection links left
--     by the Stage 07 gap are RELEASED (template_selection_id → null),
--     not deleted — every Season and every recorded outcome survives.
--   * The application's Zod schemas (src/lib/validation/seasons.ts)
--     validate the payload BEFORE the RPC; the migration-0005 check
--     constraints remain the final backstop and roll the whole
--     transaction back on any violation.
-- ──────────────────────────────────────────────────────────────────────

-- ──────────────────────────────────────────────────────────────────────
-- 1. Onboarding: first-focus answers + eight-step range
-- ──────────────────────────────────────────────────────────────────────

alter table public.user_onboarding
  add column first_focus_title text,
  add column first_focus_outcome text;

-- Both answers are optional ("skip either and start from a blank
-- slate"); the limits mirror the Zod schemas (seasonTitle ≤ 160,
-- seasonOutcome ≤ 2000) so a first-focus sketch flows into a Season
-- draft without surprises.
alter table public.user_onboarding
  add constraint user_onboarding_first_focus_title_check check (
    first_focus_title is null or char_length(first_focus_title) <= 160
  );
alter table public.user_onboarding
  add constraint user_onboarding_first_focus_outcome_check check (
    first_focus_outcome is null or char_length(first_focus_outcome) <= 2000
  );

-- The wizard grows to eight steps: 6 = "Your first focus" (new),
-- 7 = starting point (was 6), 8 = all set (was 7). Existing rows
-- (steps 1–7) stay valid; a user saved mid-onboarding simply resumes
-- one step earlier and is re-asked a question their saved answers can
-- prefill. Completed users are unaffected (the gate sends them to the
-- app before any step routing happens).
alter table public.user_onboarding
  drop constraint user_onboarding_current_step_check;
alter table public.user_onboarding
  add constraint user_onboarding_current_step_check
    check (current_step between 1 and 8);

-- The client saves its own step answers, so the new columns must be in
-- the column grants (completed_at stays fenced to the RPC, exactly as
-- in migration 0003).
grant insert (first_focus_title, first_focus_outcome)
  on public.user_onboarding to authenticated;
grant update (first_focus_title, first_focus_outcome)
  on public.user_onboarding to authenticated;

comment on column public.user_onboarding.first_focus_title is
  'Optional "what would you like to work on first?" answer from Stage 08 step 6 (≤ 160 chars). Used only to prefill the first Season draft — the user can ignore or edit it.';
comment on column public.user_onboarding.first_focus_outcome is
  'Optional "what would progress look like?" answer from Stage 08 step 6 (≤ 2000 chars). Used only to prefill the first Season draft outcome.';

-- ──────────────────────────────────────────────────────────────────────
-- 2. One Season per template selection — repair data, then enforce
-- ──────────────────────────────────────────────────────────────────────

-- Stage 07 could (only when the conversion RPC failed after the Season
-- insert) leave a selection linked to more than one Season. Release the
-- link from all but the most recent Season instead of deleting
-- anything: every Season, milestone, activity and recorded outcome
-- survives; the newest Season keeps the provenance link.
with ranked as (
  select id,
         row_number() over (
           partition by user_id, template_selection_id
           order by created_at desc, id desc
         ) as rn
  from public.seasons
  where template_selection_id is not null
)
update public.seasons s
set template_selection_id = null
from ranked r
where s.id = r.id
  and r.rn > 1;

-- From here on, one Season per (user, selection) is a database-level
-- guarantee — the strongest possible duplicate guard for the
-- template → Season handoff.
create unique index seasons_one_conversion_per_selection_idx
  on public.seasons (user_id, template_selection_id)
  where template_selection_id is not null;

create index seasons_user_selection_idx
  on public.seasons (user_id, template_selection_id)
  where template_selection_id is not null;

comment on index seasons_one_conversion_per_selection_idx is
  'Stage 08: a personalised template selection can only ever become one Season. Retrying a creation (refresh, retry, double tab) returns the original Season instead of duplicating it.';

-- ──────────────────────────────────────────────────────────────────────
-- 3. create_season_with_content() — transactional Season creation
--
-- SECURITY DEFINER on purpose, mirroring complete_user_onboarding()
-- (0003) and mark_template_selection_converted() (0005):
-- user_template_selections has NO client update grant, so the
-- conversion inside this function could not run as the caller. The
-- trust model is the same as every other definer function in this
-- schema: identity comes from auth.uid() (never a parameter), every
-- row is stamped with it, and the selection ownership is verified
-- before any write. A caller can only ever create Seasons that belong
-- to themselves and convert only their own selection.
--
-- Payloads are JSONB built by the application AFTER Zod validation;
-- the migration-0005 check constraints are the final backstop and any
-- violation rolls the ENTIRE transaction back (no partial Season).
-- ──────────────────────────────────────────────────────────────────────

create or replace function public.create_season_with_content(
  p_season     jsonb,
  p_milestones jsonb default '[]'::jsonb,
  p_activities jsonb default '[]'::jsonb
)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  caller         uuid := auth.uid();
  v_season_id    uuid;
  v_existing_id  uuid;
  v_selection_id uuid;
  v_item         jsonb;
  v_position     integer;
  v_milestone_id uuid;
begin
  if caller is null then
    raise exception 'create_season_with_content requires an authenticated user'
      using errcode = '42501';
  end if;

  v_selection_id := nullif(trim(coalesce(p_season->>'template_selection_id', '')), '')::uuid;

  -- Provenance guard: the selection (if any) must belong to the
  -- caller. A foreign selection id is refused before anything is
  -- written.
  if v_selection_id is not null then
    if not exists (
      select 1
      from public.user_template_selections s
      where s.id = v_selection_id
        and s.user_id = caller
    ) then
      raise exception 'selection not found for this user'
        using errcode = 'P0002';
    end if;

    -- One Season per selection, ever. A repeat attempt (refresh,
    -- retry, second tab) returns the original Season instead of
    -- creating a duplicate.
    select id into v_existing_id
      from public.seasons
      where user_id = caller
        and template_selection_id = v_selection_id
      limit 1;
    if v_existing_id is not null then
      return v_existing_id;
    end if;
  end if;

  -- Insert the Season. A repeated submission with the same key loses
  -- the race gracefully (partial unique index from migration 0005) and
  -- returns the winner.
  insert into public.seasons (
    user_id, title, description, outcome, category, custom_category,
    start_date, target_date, status, template_id,
    template_selection_id, submission_key
  ) values (
    caller,
    p_season->>'title',
    nullif(p_season->>'description', ''),
    nullif(p_season->>'outcome', ''),
    coalesce(p_season->>'category', 'custom')::season_category,
    nullif(p_season->>'custom_category', ''),
    coalesce(p_season->>'start_date', current_date::text)::date,
    nullif(p_season->>'target_date', '')::date,
    'active'::season_status,
    nullif(p_season->>'template_id', ''),
    v_selection_id,
    nullif(p_season->>'submission_key', '')::uuid
  )
  on conflict (user_id, submission_key) where submission_key is not null do nothing
  returning id into v_season_id;

  if v_season_id is null then
    select id into v_existing_id
      from public.seasons
      where user_id = caller
        and submission_key = nullif(p_season->>'submission_key', '')::uuid
      limit 1;
    if v_existing_id is not null then
      return v_existing_id;
    end if;
    raise exception 'season creation conflicted with an existing submission'
      using errcode = 'P0001';
  end if;

  -- Milestones, in the order the user arranged them.
  for v_item, v_position in
    select m, ord - 1
    from jsonb_array_elements(p_milestones) with ordinality as t(m, ord)
  loop
    insert into public.season_milestones (season_id, user_id, title, position)
    values (v_season_id, caller, v_item->>'title', v_position);
  end loop;

  -- Activities: attached to the milestone whose title matches (first
  -- in order wins), or standalone when the reference is empty/unknown.
  for v_item, v_position in
    select a, ord - 1
    from jsonb_array_elements(p_activities) with ordinality as t(a, ord)
  loop
    select m.id into v_milestone_id
      from public.season_milestones m
      where m.season_id = v_season_id
        and m.title = v_item->>'milestone'
      order by m.position
      limit 1;

    insert into public.season_activities (season_id, milestone_id, user_id, title, position)
    values (v_season_id, v_milestone_id, caller, v_item->>'title', v_position);
  end loop;

  -- Flip the Stage 06 selection to 'converted' inside the same
  -- transaction; ownership was verified above.
  if v_selection_id is not null then
    update public.user_template_selections
      set status = 'converted',
          updated_at = now()
      where id = v_selection_id
        and user_id = caller;
  end if;

  return v_season_id;
end;
$$;

revoke all on function public.create_season_with_content(jsonb, jsonb, jsonb)
  from public, anon;
grant execute on function public.create_season_with_content(jsonb, jsonb, jsonb)
  to authenticated;

comment on function public.create_season_with_content(jsonb, jsonb, jsonb) is
  'Stage 08: atomic Season creation. Creates the Season, its milestones and its activities, and converts the originating template selection in ONE transaction — partial failure is impossible. SECURITY DEFINER with JWT identity: rows are stamped with auth.uid(), foreign selections are refused, and duplicate submissions (same submission key) or an already-converted selection return the original Season. Payloads are Zod-validated upstream; migration-0005 constraints remain the backstop.';
