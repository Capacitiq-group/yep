# 0009 — First-run experience & transactional Season activation

- **Status:** Accepted
- **Stage:** 08
- **Supersedes:** none
- **Related:** [0007 — Seasons & Planning Engine](0007-seasons-planning-engine.md),
  [0008 — Preview Access Mode](0008-preview-access-mode.md)

## Context

Stage 07 shipped the Season engine, but the first-time journey had four
weak points:

1. **No onboarding → Season connection.** Onboarding recorded a
   `starting_path` intent but the completion step could only lead to
   Now Playing or the Template Library; nothing carried a new user's
   intent into their first Season.
2. **No review before creation.** `SeasonDraftForm` created an active
   Season on the first submit — no summary of exactly what would be
   saved, no chance to change course.
3. **Partial failures were possible.** The creation service wrote the
   Season, milestones and activities as separate PostgREST calls and
   logged (rather than failed) mid-flow errors. A failed milestone or
   conversion insert left a half-built Season, and a failed conversion
   RPC allowed a second Season from the same selection.
4. **Duplicate submissions on remount.** The submission key was
   generated per form mount, so a browser refresh/back produced a fresh
   key and a fresh Season.

Stage 08 requires the whole journey — onboarding, first Season, Now
Playing — to work as one connected, reliable experience.

## Decision

### 1. One transactional RPC for Season activation

Migration `0006_first_run_experience.sql` adds
`create_season_with_content(p_season jsonb, p_milestones jsonb,
p_activities jsonb) returns uuid` — a SECURITY DEFINER function
(mirroring `complete_user_onboarding` from 0003 and
`mark_template_selection_converted` from 0005) that in **one
transaction**:

- derives the caller from `auth.uid()` (never a parameter) and refuses
  to run without a session identity (`42501`);
- verifies the originating selection (if any) belongs to the caller
  before anything is written (`P0002` otherwise);
- dedupes repeats: an already-linked selection, or a submission key
  that already produced a Season, returns the original Season id
  instead of inserting (`on conflict … do nothing returning` + fallback
  read);
- inserts the Season (`status='active'`), the milestones (positions
  from array order, not client data) and the activities (milestone
  links resolved by title inside the transaction);
- flips the selection to `converted`.

The application's Zod schemas validate the payload before the call; the
migration-0005 check constraints remain the backstop and any violation
rolls back everything. The trust model is the same as every other
definer function in this schema: identity from the JWT, every row
stamped with it, RLS unchanged.

Alternatives rejected:

- *Client-side orchestration with cleanup* (delete the Season when a
  later insert fails): recoverable but unbounded — a failed cleanup
  still leaves a partial state, and "delete what you just created"
  races with the user's own actions.
- *Passing the user id as an RPC parameter*: makes the definer function
  trust a caller-supplied identity — the exact anti-pattern the
  codebase forbids.

### 2. One Season per template selection, enforced by the database

`seasons_one_conversion_per_selection_idx` is a partial unique index on
`(user_id, template_selection_id) where template_selection_id is not
null`. Pre-existing duplicate links (the Stage 07 gap) were repaired by
**releasing** the link from all but the newest Season
(`template_selection_id → null`) — nothing was deleted; every Season,
milestone, activity and recorded outcome survives.

### 3. A server-issued creation intent for "build my own"

`/app/seasons/new/own` redirects bare visits to
`/app/seasons/new/own?intent=<server-generated UUID>` and passes that
intent to the form as the submission key. The URL is stable across
refreshes and back-navigation, so one attempt = one Season. Template
mode needs no extra anchor: the selection id is the natural one (plus
the new unique index).

### 4. Review before confirm, in the form

`SeasonDraftForm` gains an edit → review → confirm flow. The review
phase renders a read-only snapshot (captured from the live form) of
exactly what will be saved; "Go back and edit" returns unchanged;
nothing is submitted until the user confirms. The draft fields stay
mounted (hidden) in review mode so the submitted payload is exactly
what was reviewed. The server re-validates everything regardless.

### 5. Onboarding grows one optional step (7 → 8)

Step 6, "Your first focus", collects two optional free-text answers
(`first_focus_title` ≤160, `first_focus_outcome` ≤2000) stored in
`user_onboarding` with matching column grants and check constraints.
Starting point moves to 7, completion to 8. The completion destination
map (`startingPathDestinations`) now sends the `custom` path to
`/app/seasons/new/own?first=1` (a server-side allowlist entry), where
the first-focus answers prefill the draft. Nothing creates a Season
implicitly — the user still reviews and confirms.

Existing rows degrade gracefully: a user saved at (old) step 6 resumes
at (new) step 6 and is re-asked starting point with their saved answer
prefilled; completed users never see step routing at all.

### 6. Activation lands on Now Playing

The creation server actions redirect to
`/app/now?welcome=first-season|new-season|template-season` (validated
against a closed list in `src/lib/first-run.ts`). The banner
(`WelcomeBanner`) only describes what actually exists, is dismissible
per browser session (sessionStorage via `useSyncExternalStore`), and
never invents progress. Duplicate submissions still land on the Season
itself (`?welcome=duplicate`), preserving the Stage 07 banner.

## Consequences

- Partial-failure handling for Season creation is gone as a *class*:
  the transaction makes it impossible rather than recoverable.
- The migration must be applied before Stage 08 code works
  (`supabase db push`).
- The SQL harness (`npm run db:test`) gained section N, which asserts
  the RPC's atomicity, idempotency, ownership refusal and the unique
  index against a real PostgreSQL server.
- `mark_template_selection_converted` remains for backwards
  compatibility but is no longer on the creation path.
- Unit tests emulate the RPC contract in `fake-supabase.ts`; the
  authoritative behaviour lives in the migration and is proven by the
  SQL harness.
