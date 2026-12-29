# Yep — The Planning Engine (Stage 07)

The Season & Planning Engine is the machinery that turns a Season from
a record into a daily companion. It is built around one promise:

> When life changes, your plan changes with it.

Design rules that shape everything below: **no streaks, no shame, no
fabricated data.** Every number shown comes from the user's own
records; every completion is recorded deliberately; missing a day is a
fact, not a failure.

---

## 1. Now Playing (`/app/now`)

The daily progress space. It answers the five questions — *what am I
working towards, what matters today, what can I realistically do, what
progress have I made, what's waiting* — from real records, with capped
lists (today ≤ 8, overdue ≤ 5, upcoming ≤ 5, waiting ≤ 5, completed ≤
5) so the page stays calm while the Season pages hold the full picture.

Sections: Today's Scene → active Seasons → "Slipped past their date"
(calm copy, no red badges of guilt) → Coming up this week → the Waiting
Room → Recently completed → **Your proof, gently** (graceful
consistency, below) → quick actions.

## 2. The Daily Scene (a Day is a Scene)

Inside Now Playing: what matters today (focus line), today's
activities, and an end-of-scene reflection — saved as one form so focus
and reflection never overwrite each other. `daily_scenes` holds one row
per user per day (`(user_id, scene_date)` unique).

Nothing is required: an empty Scene is a fine Scene, and nothing is
auto-completed by opening it.

## 3. Completion outcomes (the four honest answers)

Recording an outcome is always a deliberate user action
(`recordOutcomeAction`), backed by append-only `activity_outcomes`
rows (no update/delete grants — recorded history cannot be rewritten):

| Outcome | Behaviour |
| --- | --- |
| **Done** | Closes the activity (`status=done`, `completed_at`), timeline event `activity_completed` |
| **Done differently** | Progress through another approach — closes the activity, the description is kept in the outcome row and the story event |
| **Partial progress** | Stays open; records what was achieved and what remains (at least one required); optional reschedule; timeline event `partial_progress` |
| **Couldn't** | Stays open, optional note, optional reschedule; recorded honestly, **no story event** (a miss is information, not a headline) |

## 4. Plot Twist (§19)

A meaningful change in circumstances. A two-step, user-approved
workflow on the Season page:

1. **Explain what changed** (free text, with common-twist prompts).
2. **Review the plan:** each open activity gets a disposition —
   **keep** / **postpone** (clears the due date) / **drop**
   (`status=cancelled`, record kept).
3. **Confirm the revised plan** — only then are the dispositions
   applied.

The system never rewrites a plan automatically. Every confirmation
stores an append-only `season_changes` row (kind `plot_twist`, the
summary and the per-item dispositions) and a `plan_adjusted` timeline
event, so the history of significant change is preserved.

## 5. Detour (§20)

For a stuck or oversized activity: "what's the smallest step you could
actually do?" The answer becomes a **new, smaller activity** linked to
the original (`parent_activity_id`), due today by default. The original
stays exactly where it is — the Detour sits beside it, not instead of
it. No shame copy anywhere; the dialog frames stuckness as information.

## 6. Waiting Room (§21)

Park an activity on an external dependency: reason (required), optional
person/organisation, optional follow-up date. `activity_waiting_on`
enforces **one active waiting record per activity** (partial unique
index). Waiting activities:

- are excluded from overdue logic everywhere;
- are shown in their own Now Playing section ("out of your hands, on
  the record, never counted against you");
- return to `todo` when resolved ("Back in my hands"), keeping the
  resolved record;
- are auto-resolved if the activity is completed while waiting.

## 7. Weekly Episode Review (a Week is an Episode, `/app/episode`)

Each week gets one Episode. The page computes the week's record
**entirely from real rows**: completions (done / done differently),
couldn't notes, partial progress, waiting items started, Plot Twists,
milestones reached, Seasons completed, and how many Scenes were
touched. Then the user's own words: *what did you learn* and *what do
you want to focus on next week* — saved as one review per week
(`weekly_reviews`, unique per `(user_id, week_start)`, upserted on
re-edit).

- Past Episodes are viewable/editable via `?week=YYYY-MM-DD`; future
  weeks are refused ("reviews are written for weeks that have [happened]").
- Only the FIRST save of a week becomes a `weekly_review_saved` story
  event; re-edits are quiet updates.
- An empty week produces a calm, honest review — no fabricated
  summaries, ever.

## 8. Timeline of Proof (`/app/story`)

An append-only, user-private record of meaningful moments
(`timeline_events`; clients have select+insert only — no update or
delete grants):

`season_created`, `milestone_completed`, `activity_completed`,
`partial_progress`, `season_paused`, `season_resumed`,
`season_completed`, `season_reopened`, `season_abandoned`,
`plan_adjusted`, `weekly_review_saved`.

Each event carries metadata snapshots (season title, activity title,
outcome notes, week ranges) so the story survives the deletion of the
things it describes. The Story page groups events by day and paginates
(30 per page).

## 9. Graceful consistency (§24)

The "Your proof, gently" card replaces streak mechanics with real
indicators: outcomes recorded this week, Scenes touched this week,
milestones reached (all time), Seasons in motion, and a note when a
paused Season was picked back up ("the hardest kind of progress").
Completion percentages are never the headline; returning counts as much
as streaking.

## 10. The first-run connection (Stage 08)

The planning engine plugs into onboarding at two points:

- **Prefill**: `user_onboarding.first_focus_title` /
  `first_focus_outcome` (optional, ≤160/≤2000 chars) are read back when
  the user opens `/app/seasons/new/own?first=1` and prefill the Season
  draft. They are seeds, never commitments — the draft is fully
  editable and nothing is created until the review step is confirmed.
- **Activation**: confirming the review creates the Season, milestones
  and activities (and converts a template selection, when there is one)
  in a single transaction (`create_season_with_content`, migration
  0006), records the `season_created` story event and lands on Now
  Playing with a `?welcome=` banner. A user with no active Season gets
  the calm "Nothing in motion yet" empty state instead of any invented
  progress.

## 11. Data flow

```
Server actions (src/server/seasons/actions.ts)
  │ identity re-derived from the verified session on every call
  ▼
Services (service.ts · outcomes.ts · changes.ts · reviews.ts · story.ts)
  │ Zod-validated inputs · ownership checked through parent Season
  │ every query also scoped .eq("user_id", …) · RLS is the boundary
  ▼
PostgreSQL (migrations 0005 + 0006) ──▶ timeline_events ──▶ My Story
```

All mutations revalidate the affected paths (`/app/now`, `/app/seasons`,
`/app/story`, …) so every surface reflects the same records.
