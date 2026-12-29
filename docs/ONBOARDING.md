# Yep — Onboarding experience (Stages 05 + 08)

Status: **Active (Stage 05, extended by Stage 08)**. This document
explains the onboarding architecture, its database contract, its
integration with the Stage 02 authentication layer and the Stage 04
application shell, the Stage 08 first-Season connection, and how to
extend it without duplicating existing functionality.

---

## 1. What onboarding is (and is not)

Onboarding is an eight-step, save-and-resume wizard for newly
registered users (seven steps in Stage 05; Stage 08 inserted the
optional "first focus" step 6). Its tone follows the product philosophy:

- Users do **not** need their whole life figured out — one small
  intention is enough.
- Every substantive question is optional; "none" is a valid answer.
- Nothing in the flow is a commitment, a streak, or a formal goal.
- No device permissions are requested during onboarding.
- No fake progress, sample achievements or fabricated history is
  generated — ever.

Onboarding still does not contain product machinery. The Season engine
and template system remain separate; what Stage 08 added is a
connection: the optional first-focus answers (step 6) are read back
when the user builds their first Season, and the completion step now
leads the "build something of my own" path straight into the guided
first-Season builder.

## 2. Architecture at a glance

```
src/app/(onboarding)/                 — route group with its own intentional layout
  onboarding/page.tsx                 — entry: redirects to the saved step
  onboarding/step/[step]/page.tsx     — steps 1–8, server-enforced sequence
src/features/onboarding/
  steps.ts                            — step metadata + display copy (data, not code)
  components/                         — one component per step + shared controls
    choice-card.tsx                   — accessible radio/checkbox cards
    onboarding-progress.tsx           — deterministic "Step N of 8" indicator
    welcome/about-you/…-step.tsx      — per-step UIs (client where forms live)
    completion-step.tsx               — completion screen
    completion-actions.tsx            — the real actions that record completion
src/server/onboarding/
  service.ts                          — reads/writes, validation dispatch, pure helpers
  actions.ts                          — "use server" actions (save step, complete)
src/lib/validation/onboarding.ts      — shared Zod schemas + closed value lists
supabase/migrations/0003_onboarding.sql — table, grants, completion RPC
supabase/migrations/0006_first_run_experience.sql — first-focus columns,
    eight-step range, transactional Season-creation RPC (see SEASONS.md)
```

Conventions honoured from earlier stages:

- **`src/lib/validation/onboarding.ts` is the single source of truth**
  for the machine values (`money_finance`, `starting_path: "template"`,
  …). The server action, the client step components and the database
  check constraints all agree because they read the same lists.
- **Display copy lives in `src/features/onboarding/steps.ts`** and can
  be edited without touching validation or SQL.
- **Identity is never accepted from the browser.** Every action
  re-derives the user from the verified session (`getSessionUser()`);
  RLS is the permission boundary.
- **Server actions return `FormActionState`** (the shared shape from
  `src/lib/auth/action-state.ts`), so step forms render field errors,
  general alerts and honest failures exactly like every other Yep
  form.

## 3. The seven steps

| # | Route segment | Purpose | Data captured |
| --- | --- | --- | --- |
| 1 | `step/1` | Welcome — philosophy, the four concepts (Scenes, Episodes, Seasons, My Story) | none (Continue is a link) |
| 2 | `step/2` | About you | `preferred_name` → `user_profiles.display_name`, avatar via the existing upload system, `occupation_status` |
| 3 | `step/3` | What matters to you | `life_categories` (multi-select, 0–6) |
| 4 | `step/4` | What brings you to Yep | `joining_reasons` (multi-select, 0–8) + `joining_notes` (≤500 chars, optional) |
| 5 | `step/5` | How you prefer to work | `planning_frequency`, `planning_style`, `reminder_preference` |
| 6 | `step/6` | Your first focus (Stage 08) | `first_focus_title` (≤160 chars, optional) + `first_focus_outcome` (≤2000 chars, optional) — prefills the first Season draft |
| 7 | `step/7` | Your starting point | `starting_path` (`explore` \| `template` \| `custom`) |
| 8 | `step/8` | Completion ("Your next chapter starts here.") | none — the primary action records completion |

Notes on deliberate choices:

- **Step 2 reuses the profile, not a copy.** The preferred name is
  written to `user_profiles.display_name` (the same column the Myself
  form edits); the picture goes through the existing
  `AvatarUpload`/`updateAvatarAction`/`avatars` bucket pipeline,
  rendered **outside** the step form so HTML forms never nest.
- **Step 6 (first focus) collects, never creates.** Both answers are
  optional free text stored as `user_onboarding.first_focus_title` /
  `first_focus_outcome`. They create nothing by themselves; they are
  read back as prefill when the user later builds a Season
  (`/app/seasons/new/own?first=1`), where every part stays editable and
  the review step shows exactly what will be saved before anything is
  written.
- **Step 7 never forces a goal.** "Explore" enters the app empty-handed,
  "template" hands over to the Template Library (Stage 06 ships the
  library itself; the route exists since Stage 04), "custom" now leads
  straight into the guided first-Season builder (Stage 08). All three
  paths stay reachable from the app afterwards.
- **Step 8's buttons are real actions**, not links: completion is
  recorded through the trusted RPC and the destination is chosen from a
  server-side allowlist (`/app/now`, `/app/templates`,
  `/app/seasons/new/own?first=1` — one entry per starting path, mapped
  by `startingPathDestinations`), so the action can never become an
  open redirect.

## 4. Database changes (migration 0003)

`supabase/migrations/0003_onboarding.sql` adds **one table**:

```
user_onboarding
  user_id              uuid PK → user_profiles(id) ON DELETE CASCADE
  current_step         smallint 1..7, default 1
  occupation_status    text | null      (closed list)
  life_categories      text[] NOT NULL  (closed set, containment-checked)
  joining_reasons      text[] NOT NULL  (closed set, containment-checked)
  joining_notes        text ≤ 500 | null
  planning_frequency   text | null      (closed list)
  planning_style       text | null      (closed list)
  reminder_preference  text | null      (closed list)
  starting_path        text | null      (closed list)
  completed_at         timestamptz | null   ← server-only
  created_at / updated_at
```

Security model:

- **RLS enabled**; blanket grants revoked; policies allow
  select/insert/update **own row only** (`user_id = auth.uid()`). No
  delete policy — a wizard row lives as long as the account does.
- **Column grants fence `completed_at`.** Clients cannot set it; a
  direct `update … set completed_at` fails with SQLSTATE 42501.
- **`user_profiles.onboarding_completed` remains fenced** exactly as in
  migration 0001 (no client update grant). The new
  `complete_user_onboarding()` SECURITY DEFINER function is the only
  write path: it derives identity from the JWT (`auth.uid()` — no
  parameters to forge), stamps `completed_at` idempotently (repeated
  calls keep the first timestamp) and flips the profile flag the gate
  reads.
- **Closed value sets are enforced twice**: Zod schemas at the trust
  boundary, database check constraints as the final backstop.
- No `onboarding_completed_at` column was added — `completed_at` on the
  row (plus the profile flag) covers it; `preferred_name` was **not**
  duplicated — it is `display_name`.

Reversibility: the migration is a plain additive DDL file. Reverse it
with `drop table public.user_onboarding;` plus
`drop function public.complete_user_onboarding();` (no existing table
is modified).

## 5. Persistence behaviour

- **Every step save is an immediate upsert** of the user's row
  (`saveOnboardingStep` → `.upsert(…, { onConflict: "user_id" })`).
  Refreshing the browser, closing the tab, signing out and returning,
  or abandoning the wizard for a week all resume from the database —
  never from browser state.
- **The step pointer advances with each save** (`current_step =
  step + 1`, capped at 7), so "resume" lands on the next unfinished
  step.
- **Steps own their columns.** The column mapper
  (`onboardingAnswersToColumns`) emits only the keys present in a
  step's validated answers, so saving step 6 cannot wipe the answers
  saved at step 3. Revisiting a step and clearing a choice is an
  explicit, legitimate update (the key is present with `null`).
- **Completion is a separate, explicit act** at step 7 — reaching the
  end of the questions does *not* mark a user onboarded; the completion
  buttons do. A user who abandons on the completion screen resumes
  there and finishes with one click.
- **Re-submission is safe everywhere**: upserts are idempotent per
  step, and the completion RPC keeps the original timestamp.
- Editable preferences remain editable later through Myself (profile
  form edits the same fields); onboarding answers on `user_onboarding`
  are available to future stages as plain data — no component couples
  to them.

### 4b. Migration 0006 — the Stage 08 first-run additions

`supabase/migrations/0006_first_run_experience.sql` extends onboarding
in three ways:

1. `user_onboarding` gains `first_focus_title` (≤160 chars) and
   `first_focus_outcome` (≤2000 chars), with column grants so the
   normal step-save path can write them. `completed_at` stays fenced to
   the completion RPC exactly as before.
2. `current_step` widens from 1–7 to **1–8**. Existing rows stay valid:
   a user saved at step 6 (previously starting point) resumes at the
   new step 6 (first focus) and continues into starting point (7),
   where their previously saved `starting_path` prefills the answer.
   Completed users are unaffected — the gate sends them to the app
   before any step routing happens.
3. It also adds the transactional Season-creation RPC and the
   one-Season-per-selection unique index — those are documented in
   `docs/SEASONS.md` §5 and `docs/decisions/0009-first-run-experience.md`.

## 6. Routing & authentication integration

Redirect matrix (all enforced server-side; the proxy stays optimistic
and cheap):

| Who | Where | Result |
| --- | --- | --- |
| Unauthenticated | `/onboarding/**` | proxy → `/login?next=/onboarding/…` |
| Signed in, not onboarded | `/app/**` (incl. `/app/now`) | `(application)` layout → `/onboarding` → entry page → saved step |
| Signed in, not onboarded | `/onboarding/step/N` with N > saved step | step page → redirect to saved step (no skipping) |
| Signed in, not onboarded | `/onboarding/step/N` with N ≤ saved step | rendered, answers refilled from the database |
| Signed in, completed | `/onboarding/**` | `(onboarding)` layout → `/app/now` (never shown again) |
| Anyone | `/login`, `/register`, `/forgot-password` while signed in | unchanged (proxy → `/app/now`; the layout gate then corrects if onboarding is pending) |

Post-authentication destinations were made onboarding-aware so users do
not hop through the app just to get bounced:

- `loginAction`: with an explicit safe `?next=`, honours it (the
  `(application)` layout still enforces onboarding there); otherwise
  redirects to the resume step or the app home.
- `registerAction` and `/auth/callback` default to the same
  onboarding-aware destination.
- Email verification (`/auth/confirm`, `/verify-email`) and password
  recovery flows are untouched and continue to work; the gate simply
  corrects course on the first guarded page.

**No redirect loops are possible:** the `(application)` layout bounces
users with `onboarding_completed ≠ true` to `/onboarding`, and the
`(onboarding)` layout bounces users with it set to `/app/now`. The two
conditions are mutually exclusive on the same field, and both fail
closed (an unreadable profile counts as "not onboarded", which routes
to onboarding — the honest state when the database cannot be reached).

The proxy (`src/proxy.ts`) gained exactly one behaviour: `/onboarding`
and `/onboarding/**` require a session. It does **not** query onboarding
state — that stays in the layouts, keeping the proxy's per-request cost
unchanged.

## 7. Testing

### Automated (run in CI and locally)

```bash
npm test                # includes:
                        #   tests/lib/validation/onboarding.test.ts
                        #   tests/server/onboarding.test.ts
                        #   tests/features/onboarding-steps.test.ts
npm run typecheck
npm run lint
npm run build
```

- `tests/lib/validation/onboarding.test.ts` — closed value sets,
  everything-optional behaviour, step parsing/clamping, the completion
  destination allowlist.
- `tests/server/onboarding.test.ts` — resume-path mapping, the
  snake_case column mapping (including "steps own their columns"),
  per-step validation dispatch, and the service against a mocked
  Supabase client (first save, overwrite, pointer cap, failure paths,
  fail-closed status reads).
- `tests/features/onboarding-steps.test.ts` — the copy/value contract
  between `steps.ts` and the validation lists, plus a language check
  against pressure/streak phrasing.

### Database harness

```bash
npm run db:test
```

Section **K** of `supabase/tests/run-local-tests.mjs` asserts the
migration 0003 claims against a real PostgreSQL: RLS enabled, anon
denied, own-row insert/read/update, cross-user denials (insert policy +
RLS-filtered read/update), `completed_at` fenced from clients, the RPC
denied to anon and idempotent for the owner, the profile flag flip, and
cascade deletion with the account. Requires PostgreSQL 15+ (see
`docs/SUPABASE-SETUP.md`; any server reachable at
`YEP_DB_TEST_HOST/PORT/USER` works — no Docker needed).

### Browser QA (this stage was verified with the QA stub)

The repository's QA setup (`.env.local` pointing at a local GoTrue/
PostgREST/storage stub — QA-only infrastructure, never committed)
allows the **real application code paths** to be exercised in a real
browser: register → land on step 1 → complete all seven steps → land
on Now Playing; sign out mid-way → sign back in → resume at the saved
step; direct URL entry to a later step → bounced to the resume step;
completed users going straight to `/app/now`. Distinguish this clearly
from live-Supabase testing: RLS and the RPC are emulated by the stub at
the application boundary and **asserted for real** by `npm run db:test`
when a PostgreSQL server is available. Neither was run against a
hosted Supabase project in this stage (no project credentials in the
sandbox) — the split is documented honestly in the stage report.

## 8. Environment variables

**None are new.** Onboarding uses the existing Supabase configuration
(`NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`) and the
existing avatar bucket. The completion RPC runs with the user's session
— no service-role key is required, and onboarding must never be gated
on `SUPABASE_SERVICE_ROLE_KEY` being configured.

## 9. Extending onboarding without duplicating the profile system

For future contributors:

1. **Adding/renaming a step**: update `onboardingSteps` in
   `src/features/onboarding/steps.ts` (ids are the `current_step`
   values), add a schema in `src/lib/validation/onboarding.ts`,
   dispatch it in `validateStepAnswers`, extend the column map in
   `saveOnboardingStep`/`onboardingAnswersToColumns` + migration, and
   bump `onboardingStepCount`/the check constraint range. Render the
   step in `step/[step]/page.tsx`.
2. **Adding a question to an existing step**: add the value to the
   closed list, the Zod schema, the check constraint, the option copy
   in `steps.ts`, and the control in the step component. Update the
   harness section K with the new constraint if it is database-checked.
3. **Do NOT** create a second profile table, a second avatar path, or a
   parallel "preferences" store. Onboarding writes the existing
   `user_profiles`/`user_onboarding` rows through the RLS-scoped server
   client; anything privileged goes through a SECURITY DEFINER function
   with JWT-derived identity, following `complete_user_onboarding()`.
4. **Do NOT** auto-advance completion from anywhere but the completion
   action — the product promise is that users finish onboarding when
   they decide to.
5. Later stages that consume onboarding answers (plan builder, seasons,
   notifications) should read `user_onboarding` directly (via a service
   in `src/server/<feature>/`) rather than importing onboarding React
   components — data is the contract, not the UI.
