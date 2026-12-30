# Yep — Architecture

Status: **Stage 09 — Immersive 3D world foundation.** This document
describes what exists today and the conventions every later stage must
follow.

## 1. System at a glance

```
Browser (React 19 / Next.js App Router)
  │  pages & client components — never hold secrets
  ▼
Next.js on Vercel (Node runtime)
  ├── src/proxy.ts                    — Supabase session refresh + optimistic
  │                                     route guards (NOT the permission boundary)
  ├── Route handlers / Server Actions  — thin controllers: validate, authorise, delegate
  ├── src/server/*                     — business logic (services, authorisation)
  └── src/lib/*                        — integration boundaries (the ONLY vendor callers)
        ├── supabase/  → Supabase PostgreSQL, Auth, Storage (RLS = permission boundary)
        ├── ai/        → DeepSeek API (metered, credit-consuming)
        ├── email/     → Resend (transactional email)
        └── payments/  → Paystack (checkout + signed webhooks)
```

Vendor SDKs/SDK-less clients are deliberately wrapped: everything in
`src/lib/*` imports `server-only` where it touches secrets, validates
its own environment lazily, and raises the shared error classes from
`@/lib/errors`. No vendor types, URLs or credentials appear anywhere
else.

## 2. Folder map

| Path | Purpose |
| --- | --- |
| `src/app/` | Route groups: `(marketing)` the public entry screen (+ terms/privacy), `(auth)` account screens, `(onboarding)` the Stage 05 wizard, `(application)` guarded app area. Route handlers under `src/app/auth/` for email-link confirmation. |
| `src/proxy.ts` | Next.js 16 proxy (formerly middleware): session cookie maintenance + optimistic route guards. |
| `src/components/ui/` | Reusable presentational components (Button, Card, Badge, Container, Input, Select, PasswordInput, Checkbox, Field, Alert, SubmitButton). State-complete: hover, focus, pressed, disabled, loading. |
| `src/components/layout/` | Layout chrome: public site header, app header (mobile/tablet) and the `layout/app/` shell parts — sidebar, sidebar nav, mobile bottom nav, account menu, page header, hash scroll. |
| `src/config/` | Product identity strings and the central navigation model (`appNavItems` — the single source of truth for routes, labels, icons and page titles). |
| `src/features/` | Feature-layer components: `auth/` forms (+ the preview six-digit verification), `settings/` profile & preferences editors, `onboarding/` the Stage 05 wizard, `templates/` the Stage 06 Template Library, `seasons/` the Stage 07 Season UI (draft form, workspace, dialogs, lifecycle controls), `today/` the Daily Scene card, `weekly-review/` the Episode form, `world/` the Stage 09 immersive 3D world (pure data→world mapping, scene components, camera rig, panels, guide, fallback), `design-system/` gallery. |
| `src/lib/supabase/` | Browser, server (anon + cookies), proxy and admin (service-role) clients; shared config gate; generated database types. |
| `src/lib/auth/` | Auth-specific pure logic: safe redirects, error copy, action-state shape. |
| `src/lib/validation/` | Shared Zod schemas (auth forms, profile, preferences, avatar rules) used by client AND server. |
| `src/lib/ai/` | DeepSeek boundary. Credit metering wraps calls here — never beside them. |
| `src/lib/email/` | Resend boundary. |
| `src/lib/payments/` | Paystack boundary + webhook signature verification. |
| `src/lib/env.ts` | Environment variable registry + safe accessors. |
| `src/lib/errors.ts` | Shared error classes (`EnvVarMissingError`, `IntegrationError`). |
| `src/lib/utils/` | Small helpers (`cn`). |
| `src/server/` | Server-side business logic (see `src/server/README.md`): `auth/` session, actions, profile services and the preview actions; `onboarding/` wizard state and completion; `templates/` favourites + selections; `seasons/` the Stage 07 planning engine — service, outcomes, changes, reviews, now-playing, story, world (Stage 09 world data), actions and date helpers. |
| `src/types/` | Cross-cutting shared types (`Result`, helpers). |
| `supabase/migrations/` | Version-controlled SQL schema (user foundation, storage buckets, onboarding, template library, season & planning engine, first-run experience). |
| `supabase/tests/` | Executable migration/RLS verification harness (sections A–N, one per security claim area). |
| `tests/` | Vitest unit tests (lib, server, features, ui) + shared stubs. |
| `scripts/check-contrast.mjs` | Palette contrast gate (`npm run check:contrast`): WCAG ratios for every rendered foreground/background pair, plus banned-colour guardrails. |
| `docs/` | Architecture, onboarding, product rules, decision records, Supabase setup. |

## 3. Module map (product modules → architectural homes)

The twenty product modules and where their code will live. Directories
are created when a module's stage begins — empty scaffolds are
intentionally avoided.

| # | Module | Home |
| --- | --- | --- |
| 1 | Onboarding — **shipped in Stage 05** | `src/features/onboarding` + `src/app/(onboarding)` + `src/server/onboarding` |
| 2 | Template Library — **shipped in Stage 06** | `src/features/templates` + `src/app/(application)/app/templates` + `src/server/templates` + migration 0004 |
| 3 | Goal Understanding & Plan Building | `src/features/planning` + `src/lib/ai` (DeepSeek) |
| 4 | Seasons & Milestones — **shipped in Stage 07** | `src/features/seasons` + `src/server/seasons` + migration 0005 |
| 5 | First-run experience — **shipped in Stage 08** | onboarding step 6 + `/app/seasons/new/own?first=1` prefill + `create_season_with_content()` RPC + `/app/now?welcome=` banner; migration 0006 + `src/lib/first-run.ts` |
| 5 | Now Playing / Today's Scene — **shipped in Stage 07; immersive world in Stage 09** | `src/features/today` + `src/features/world` + `src/app/(application)/app/now` |
| 6 | Progress Recording — **shipped in Stage 07** (outcome records) | `src/server/seasons/outcomes.ts` |
| 7 | Detour — **shipped in Stage 07** | `src/features/seasons/components/activity-card.tsx` |
| 8 | Plot Twist — **shipped in Stage 07** | `src/features/seasons/components/plot-twist-dialog.tsx` + `src/server/seasons/changes.ts` |
| 9 | Waiting Room — **shipped in Stage 07** | `src/server/seasons/outcomes.ts` + Waiting Room UI |
| 10 | Weekly Episode Review — **shipped in Stage 07** | `src/features/weekly-review` + `src/app/(application)/app/episode` |
| 11 | Timeline of Proof / My Story — **shipped in Stage 07** | `src/server/seasons/story.ts` + `src/app/(application)/app/story` |
| 12 | Comeback & Graceful Consistency — **first indicators shipped in Stage 07** | Now Playing "Your proof, gently" |
| 13 | Personal Insights | `src/features/insights` |
| 14 | AI assistance & credit management | `src/features/ai-credits` + `src/lib/ai` |
| 15 | Subscriptions & payments | `src/features/billing` + `src/lib/payments` + `src/app/api/webhooks/paystack` |
| 16 | Help Centre & support tickets | `src/features/support` |
| 17 | Administration | `src/app/admin` + `src/server/admin` |
| 18 | Notifications & preferences — **preference storage & effects shipped in Workstream 3; delivery channels reserved** | `src/features/settings` + `src/server/auth/settings-actions.ts` + migration 0007 (see `docs/MYSELF-SETTINGS.md`) |
| 19 | Profiles & personal settings — **shipped in Workstream 3** | `src/features/settings` + `src/app/(application)/app/myself` + `src/server/auth/account-*` (see `docs/MYSELF-SETTINGS.md`) |
| 20 | Future widget support | Public API surface under `src/app/api/` (contract-first) |

## 4. Environment & secrets discipline

- All variable names are registered in `src/lib/env.ts`.
- Stage 07 adds the optional preview pair
  (`YEP_PREVIEW_ACCESS_ENABLED` / `YEP_PREVIEW_ACCESS_SECRET`) — both
  server-side, disabled by default; see `docs/AUTHENTICATION.md`.
- Secrets are read **lazily at call time** inside `server-only` modules,
  so the app builds, boots and renders without credentials, and any
  missing configuration surfaces as a descriptive
  `EnvVarMissingError` naming the variable.
- Only `NEXT_PUBLIC_*` values may reach the browser; the anon key is
  public by design and protected by RLS. The service-role key, DeepSeek,
  Resend and Paystack keys are server-side only — enforced by the
  `server-only` import guard at build time.
- `.env.local` is git-ignored; `.env.example` documents every variable.

## 5. Authentication model (Stage 02)

- **Provider:** Supabase Auth, email + password. No mock or local-only
  auth anywhere.
- **Sessions:** httpOnly, SameSite cookies maintained by
  `src/proxy.ts` (the @supabase/ssr refresh pattern). Expired refresh
  tokens degrade to "signed out", never to a broken page.
- **Identity source:** `src/server/auth/session.ts` derives identity
  from `auth.getUser()` (verified with the Auth server) — never from
  browser-supplied ids. Server components call `requireUser()`.
- **Route matrix:** `/` renders the public entry screen for signed-out visitors and redirects signed-in users to `/app/now` (the onboarding gate in the `(application)` layout then routes unfinished accounts to their saved step — the pair cannot loop); `/app/**` requires a session (destinations: `/app/now` — the post-auth landing page, `/app/seasons`, `/app/story`, `/app/insights`, `/app/myself`, `/app/templates`); `/app` and `/app/settings` redirect to their Stage 04 homes; `/onboarding/**` requires a session, and completion is gated server-side: unfinished users are routed to their saved step by the `(application)` layout, completed users are sent straight to `/app/now` by the `(onboarding)` layout; `/reset-password`
  requires the recovery session; `/login`, `/register`,
  `/forgot-password` bounce signed-in users; everything else is public.
  The proxy is the optimistic layer; the `(application)` and
  `(onboarding)` layouts and every protected page re-verify server-side.
  Post-auth destinations (login without an explicit `next`,
  registration, code exchange) are onboarding-aware. The full redirect
  matrix lives in `docs/ONBOARDING.md`.
- **Email flows:** signup confirmation and password recovery both land
  on `/auth/confirm?token_hash=…` (cross-browser-safe) or
  `/auth/callback?code=…` (same-browser). Expired/invalid links land
  on honest error states, never raw vendor errors.
- **Login/recovery responses are enumeration-safe** (fixed copy).
  Registration duplicate handling is the documented exception; see the
  stage report and `src/lib/auth/errors.ts`.
- **Activity log:** coarse, append-only, identity stamped by the
  database function from the JWT — never from client input.

## 6. Data model (Stage 02 + Stage 05–08)

`supabase/migrations/0001_user_foundation.sql` establishes:

| Table | Ownership | Client access |
| --- | --- | --- |
| `user_profiles` | one row per auth user (FK cascade) | select/insert/update **own row**; column grants exclude `account_status`, `onboarding_completed`, audit timestamps |
| `user_preferences` | one row per user | select/insert/update own row |
| `user_subscriptions` | one live row per user (partial unique index) | select own row only — writes are service-role |
| `user_roles` | `(user_id, role)`; every account starts as `user` | select own roles only — no client write path exists |
| `user_activity_log` | append-only | select own rows; inserts via `log_user_activity()` (definer function, JWT identity) or service role |

`supabase/migrations/0003_onboarding.sql` adds the Stage 05 wizard
state:

| Table | Ownership | Client access |
| --- | --- | --- |
| `user_onboarding` | one row per user (FK cascade) | select/insert/update **own row**; column grants exclude `completed_at` — completion flows through `complete_user_onboarding()` (definer, JWT identity), which is also the only writer of `user_profiles.onboarding_completed` |

`supabase/migrations/0004_template_library.sql` adds the Stage 06
Template Library data (definitions are seed data in
`src/features/templates/data` — see `docs/TEMPLATES.md` and
ADR-0006):

| Table | Ownership | Client access |
| --- | --- | --- |
| `template_favourites` | one row per (user, template) (FK cascade) | select/insert/delete **own rows** |
| `user_template_selections` | personalised copies of templates (FK cascade) | select/insert **own rows**; status transitions go through the Stage 07 `mark_template_selection_converted()` RPC — no client update grant exists |

`supabase/migrations/0006_first_run_experience.sql` adds the Stage 08
first-run layer: `user_onboarding.first_focus_title`/`_outcome` and the
1–8 step range; the `create_season_with_content()` SECURITY DEFINER RPC
(atomic Season + milestones + activities + selection conversion, JWT
identity, duplicate-safe); the `seasons_one_conversion_per_selection_idx`
partial unique index (one Season per template selection, enforced by the
database); and a release-not-delete repair for any Stage 07 duplicate
selection links.

`supabase/migrations/0005_season_planning_engine.sql` adds the Stage 07
planning engine:

| Table | Ownership | Client access |
| --- | --- | --- |
| `seasons` | one row per user Season (FK cascade) | select/insert/update/delete **own rows**; duplicate submissions blocked by a partial unique `(user_id, submission_key)` index |
| `season_milestones` | milestones of a Season (FK cascade) | own rows; `position` ordering, status + completion columns |
| `season_activities` | activities of a Season (FK cascade) | own rows; `milestone_id ON DELETE SET NULL` keeps activity history; `parent_activity_id` links Detours |
| `activity_outcomes` | append-only honest completion records (FK cascade via activity) | select/insert own rows only — **no update/delete grants** |
| `activity_waiting_on` | the Waiting Room (FK cascade via activity) | select/insert/update own rows; one ACTIVE record per activity (partial unique index) |
| `season_changes` | Plot Twists & adjustment history (FK cascade) | select/insert own rows only |
| `daily_scenes` | one Scene per user per day (PK `(user_id, scene_date)`) | select/insert/update own rows |
| `weekly_reviews` | one Episode review per week (unique `(user_id, week_start)`) | select/insert/update own rows |
| `timeline_events` | the Timeline of Proof (FK cascade; `season_id ON DELETE SET NULL` keeps the story) | select/insert own rows only |

All user tables: RLS enabled, blanket grants revoked, policies scoped
to `auth.uid()`. Every claim above is enforced by the executable
harness in `supabase/tests/run-local-tests.mjs` (168 checks across
sections A–M).

All user tables: RLS enabled, blanket grants revoked, policies scoped
to `auth.uid()`. Every claim in these tables is enforced by the
executable harness in `supabase/tests/run-local-tests.mjs`.

## 7. Error handling strategy

- Boundaries raise `IntegrationError` (vendor failures) and
  `EnvVarMissingError` (configuration); both carry integration name and
  HTTP status where applicable.
- Server actions return the shared `FormActionState` — field errors,
  general alerts and success confirmations; raw vendor errors stay in
  server logs (`src/lib/auth/errors.ts` maps codes to user copy).
- Services return `Result<T>` for expected business failures; thrown
  errors are reserved for exceptional states.
- UI states required everywhere: loading, empty, error, disabled —
  components in `src/components/ui/` already implement the full
  interaction-state standard.

## 8. Product rules with architectural consequences

See `docs/product-rules.md` for the full list. Highlights that shape
code: AI credits are consumed only by real DeepSeek calls (metered in
`src/lib/ai`); manual features never depend on AI availability;
historical progress is append-only in spirit — updates require user
approval; completed vs partial activity states are always
distinguishable; inactivity never erases records.

## 9. Security model

1. **RLS is the permission boundary.** Every user table gets RLS scoped
   to `auth.uid()`; service-role access is restricted to trusted admin
   jobs via `src/lib/supabase/admin.ts`.
2. **Server-side authorisation.** Permission checks live in services
   and route handlers; client-side UI restrictions are never the only
   control. Identity comes from the verified session, never the browser.
3. **Privilege escalation is structural-impossible by design:** no
   client write grants or policies exist on `user_roles` or
   `user_subscriptions`, and column grants fence profile fields.
4. **Webhook integrity.** Paystack webhooks are verified against the
   raw body with HMAC-SHA512 in constant time before parsing.
5. **No secrets in the repo.** `.env*` is git-ignored (except
   `.env.example`, which holds empty values only).
6. **Redirect safety.** Every `?next=` passes `parseSafeRedirect`
   (same-origin internal paths only; auth pages rejected to prevent
   loops).
7. **Storage privacy.** Private buckets; objects must live in the
   owner's uid folder (enforced by policy), rendered via short-lived
   signed URLs.
8. **Verified claims.** The RLS/privilege model is asserted
   automatically by `supabase/tests/run-local-tests.mjs` (168 checks,
   sections A–M).
9. **Preview access is a closed gate.** `src/lib/preview-access.ts`
   fails closed: without BOTH environment variables, simulated
   verification is refused and the bootstrap endpoint 404s. The
   service-role key never leaves server-only modules; the preview
   secret is compared timing-safe and never serialised. Production
   authentication is untouched (asserted by
   `tests/server/preview-auth.test.ts`).

## 10. Testing strategy

- Unit tests (Vitest) cover boundaries and pure logic: env handling,
  vendor clients (missing-config + happy paths with mocked `fetch`),
  signature verification, shared utils, validation schemas, safe
  redirects, auth error mapping. Run with `npm test`.
- Database tests (`npm run db:test`) apply migrations 0001–0006 to a real
  PostgreSQL (local via the Supabase stub, or remote against a project)
  and assert schema, triggers, RLS, grants and cascades.
- `npm run typecheck`, `npm run lint`, `npm run build` gate every
  stage.
- Browser-based checks cover rendered output and interaction states
  where tooling allows; limitations are reported honestly.

## 11. Portability

The stack is chosen to stay replaceable: business logic is
framework-plain (async functions), vendors are wrapped behind
`src/lib/*` boundaries with typed interfaces, and money/credits flow
only through those boundaries. Swapping DeepSeek for another LLM, or
self-hosting Postgres instead of Supabase, touches one folder per
concern — not the application.
