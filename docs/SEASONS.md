# Yep — Seasons (Stage 07)

A **Season** is Yep's unit of planned progress: a flexible arc around
one ambition. Approximately ninety days is a **suggestion, never a
rule** — there is no forced target date, no compulsory 90-day shape,
and a Season whose dates have passed is never treated as a failure.

> When life changes, your plan changes with it.

Day = **Scene**, Week = **Episode**, ~90 days = **Season**. The planning
machinery around Seasons (daily view, Plot Twist, Detour, Waiting Room,
reviews) is documented in `docs/PLANNING-ENGINE.md`.

---

## 1. What a Season contains

| Field | Notes |
| --- | --- |
| Title | 1–160 chars |
| Description ("why it matters") | optional |
| Outcome ("what success looks like") | optional, editable |
| Category | the six Template Library categories + **Custom** (with a free-text name) |
| Start date | defaults to today |
| Target date | **optional** — "dates guide, they never police" |
| Review date | optional gentle check-in |
| Status | lifecycle (below) |
| Template provenance | `template_id` slug + `template_selection_id` when started from Stage 06 |
| Milestones & activities | both optional, freely editable |

## 2. Lifecycle

States and the allowed transitions (enforced by
`src/features/seasons/lifecycle.ts` and the service layer; contradictory
states are impossible):

```
draft ──▶ active ──▶ paused ──┐
  │          │ ▲  waiting ────┤ (both return to active)
  │          ▼ │               │
  │        completed          │
  │          │ ▲               │
  │      archived ◀────────────┘
  └──▶ abandoned ──▶ active (revisit)
```

| State | Meaning | Key behaviour |
| --- | --- | --- |
| `draft` | Shaped but not started | Never appears as a priority |
| `active` | In motion | The only state Now Playing treats as current |
| `paused` | Deliberately set down by the user | Excluded from active priorities; distinguishable from waiting |
| `waiting` | Blocked on something external | Distinct badge; excluded from overdue logic |
| `completed` | Carried to its outcome | Keeps full milestone/activity history; completion recorded as a timeline event; can be **revisited** (`completed → active`) without destroying the record |
| `archived` | Filed away | Terminal in the product; nothing deleted |
| `abandoned` | A direction stepped away from | History kept; can be picked back up |

**No automatic transitions.** A passed target date changes nothing by
itself — status changes are explicit user decisions confirmed in the UI
(destructive/hard-to-reverse moves ask first).

## 3. Milestones

Meaningful stages towards the outcome: title, optional description,
optional target date, order (reorder up/down), status
(`active`/`completed`), completion timestamp.

- Optional by design — a Season may run on activities alone.
- **Deleting a milestone never deletes its activities** (`milestone_id`
  is `ON DELETE SET NULL`); they keep their records and float to the
  Season's general list.
- Marking reached (`completed`) writes a `milestone_completed` timeline
  event; **reopening** resets the row but the original completion stays
  in the story.

## 4. Activities

Concrete actions: title, description, optional due date, optional
estimate (1–600 min), priority (low/normal/high), status
(`todo`/`done`/`paused`/`waiting`/`cancelled`), order, optional
milestone link, optional parent link (Detours).

- `waiting` is the Waiting Room state (§21 of the stage spec) — waiting
  activities are **never counted as overdue**.
- `cancelled` ("dropped") keeps the record; a dropped activity can be
  restored.
- Deleting an activity cascades its outcome rows (they are meaningless
  without it) but Timeline of Proof entries about completed work
  survive with their metadata snapshots.

## 5. Creation

Two honest entry points (`/app/seasons/new`):

1. **Start with a template** — from the Template Library or from a
   saved Stage 06 selection. The selection (a personalised snapshot:
   name, outcome, dates, kept milestone/activity ids) is expanded
   against the version-controlled catalogue into an **editable draft**.
   Submitting creates a private Season, links the provenance
   (`template_id` + `template_selection_id`), flips the selection to
   `converted` via the SECURITY DEFINER RPC
   (`mark_template_selection_converted` — the only writer of that
   status), and records a `season_created` story event. **The shared
   template is never modified** — every write targets the user's own
   rows.
2. **Build my own** — a blank draft: name, why it matters, outcome,
   category, start date, optional target date, optional starting
   milestones. Starting simple is a first-class option.

**Duplicate prevention:** every creation attempt carries a
client-generated `submission_key` (UUID). A retry or refresh with the
same key returns the original Season instead of duplicating it (partial
unique index `(user_id, submission_key)` + service-level check).

## 6. Deletion

Deleting a Season is explicit, explained and confirmed. Consequences
(spelled out in the dialog): milestones, activities, recorded outcomes,
waiting notes and change history are removed with the Season; **the
Timeline of Proof survives** (`season_id` is cleared, titles live in the
event metadata), so the story never loses what actually happened.

## 7. Where things live

| Path | Purpose |
| --- | --- |
| `src/features/seasons/types.ts` | Domain types, categories |
| `src/features/seasons/lifecycle.ts` | Status metadata, transition map, outcome definitions, timeline event metadata |
| `src/lib/validation/seasons.ts` | Shared Zod schemas (client UX + server security) |
| `src/server/seasons/service.ts` | Season/milestone/activity CRUD, lifecycle, creation flows, selection resolution |
| `src/server/seasons/outcomes.ts` | Outcomes, Detour, Waiting Room |
| `src/server/seasons/changes.ts` | Plot Twist, change history |
| `src/server/seasons/reviews.ts` | Daily Scenes, Weekly Episode Reviews, honest week stats |
| `src/server/seasons/now-playing.ts` | Now Playing aggregation (capped lists, gentle-consistency counters) |
| `src/server/seasons/story.ts` | Timeline of Proof reader (paginated) |
| `src/server/seasons/actions.ts` | Server actions (identity re-derived from the session on every call) |
| `src/app/(application)/app/seasons/**` | List, chooser, build-own, from-template, detail pages |
| `supabase/migrations/0005_season_planning_engine.sql` | All tables, enums, RLS, grants, RPC, indexes |
| `tests/server/seasons.test.ts` | Service behaviour incl. isolation, lifecycle, honest outcomes, dedupe |
| `tests/features/seasons-lifecycle.test.ts` | Transition map + outcome semantics |
| `supabase/tests/run-local-tests.mjs` (sections L & M) | Database-level RLS/constraint/RPC assertions |
