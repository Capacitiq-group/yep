# 0007 — Season & Planning Engine schema and honest-progress model

- **Status:** Accepted (Stage 07)
- **Builds on:** [0006 template library data](0006-template-library-data.md), migration conventions from Stage 02/05

## Context

Stage 07 turns the shell + catalogue into a functional planning
product: Seasons with milestones and activities, honest completion
records, Plot Twists (user-approved plan adjustments), the Waiting
Room, Daily Scenes, Weekly Episode Reviews and the Timeline of Proof —
with RLS on every row and no fabricated data anywhere.

## Decision

1. **Nine tables in one additive migration (`0005`)**, all under the
   established conventions (FK to `user_profiles` with cascade,
   RLS-only access, blanket grants revoked then earned back
   column-by-column, `set_updated_at` triggers): `seasons`,
   `season_milestones`, `season_activities`, `activity_outcomes`,
   `activity_waiting_on`, `season_changes`, `daily_scenes`,
   `weekly_reviews`, `timeline_events`.
2. **History is structurally preserved.** Deleting a milestone keeps
   its activities (`ON DELETE SET NULL`); deleting a Season keeps its
   timeline events (`season_id ON DELETE SET NULL`, titles live in
   event metadata); outcomes are append-only (no update/delete grants);
   no lifecycle transition ever erases records.
3. **Outcomes are separate rows, not status flips.** `done` and
   `done_differently` close the activity; `couldn't` and `partial`
   keep it open. Nothing is ever recorded automatically.
4. **Lifecycle is a service-enforced transition map** (no DB-enforced
   graph): draft → active ⇄ paused/waiting, → completed →
   archived/revisit, abandoned → revisit/archive. Waiting is distinct
   from paused. A passed target date triggers nothing.
5. **Duplicate submissions are blocked twice:** the service checks the
   caller's `(user_id, submission_key)` before creating, and a partial
   unique index backstops the race.
6. **The Stage 06 handoff completes via RPC, not grants.**
   `mark_template_selection_converted(uuid)` is SECURITY DEFINER with
   JWT identity — the only writer of
   `user_template_selections.status='converted'`. The client update
   grant stays withheld.
7. **Dates are user-timezone-aware `YYYY-MM-DD` strings** computed in
   pure helpers (`src/lib/utils/dates.ts`); target dates are optional
   and never policed.

## Consequences

- Every number the UI shows derives from real rows (week stats, gentle
  consistency) — fabrication is structurally impossible.
- Milestone/activity deletion is safe by default; Season deletion is an
  explicit, explained confirmation flow.
- The AI plan-builder stage (later) can consume Seasons as-is: the
  schema needs no rewrite, only new writers.
