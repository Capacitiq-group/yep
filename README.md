# Yep.

> ChatGPT answers when you ask. **Yep shows up and keeps your story going.**
>
> _When life changes, your plan changes with it._

Yep is an intelligent personal progress platform: it turns ambitions into
living journeys, offers practical daily guidance, adapts plans when
circumstances change, and documents genuine progress. Users are the main
characters of their own journeys — the application never fabricates
achievements.

**Status: Stage 09 of 20 — Immersive 3D world foundation.**
Yep is now a functional personal progress platform, not a shell:

- **Now Playing opens into a world (Stage 09).** The daily space is a
  real, interactive 3D environment built with React Three Fiber: the
  active Season is a path through a stylised landscape, milestones are
  destinations (reached / next / ahead) along it, open activities are
  objects beside it, and what's out of your hands rests at the Waiting
  Shore. Every object comes from real records — selecting one opens a
  contextual panel wired to the same systems as everywhere else (the
  four honest outcomes, Detour, Waiting Room), the camera is a
  deliberately constrained orbit (mouse, touch and keyboard), and the
  page stays fully usable without WebGL through an equivalent flat
  view. Reduced motion stills the whole world. Details:
  [`docs/IMMERSIVE-EXPERIENCE.md`](docs/IMMERSIVE-EXPERIENCE.md) and
  [ADR-0010](docs/decisions/0010-immersive-3d-world.md).

- **The first-time journey is connected (Stage 08).** Onboarding now
  asks one optional question — "what would you like to work on first?"
  — and the answer prefills the guided first-Season builder. Every
  Season passes through a **review-before-confirm** summary, activates
  in a **single database transaction** (no half-saved plans), and lands
  on Now Playing with an honest welcome banner. Duplicate Seasons are
  impossible: server-issued attempt intents, submission-key dedupe and
  a one-Season-per-template-selection database constraint.
- **Seasons & the planning engine.** Create Seasons from a template or
  from scratch (`/app/seasons/new`), manage milestones and activities,
  record the four honest completion outcomes (Done, Couldn't, Done
  differently, Partial progress), and adapt the plan when life changes:
  **Plot Twist** (user-approved plan adjustments with full history),
  **Detour** (smaller next steps), the **Waiting Room** (external
  dependencies, never counted as overdue), the **Daily Scene** and the
  **Weekly Episode Review** (`/app/episode`). The **Timeline of Proof**
  (`/app/story`) keeps an append-only, private record of every real
  moment. No streaks, no shame, no fabricated data — and a Season
  passing its dates is never treated as a failure.
- **Real access today.** In the authorised preview environment the
  owner can register and sign in **without Resend or a custom domain**:
  accounts are genuine Supabase Auth identities (server-side
  admin-confirmed), the six-digit verification is clearly labelled as a
  preview simulation, and an optional secret-gated bootstrap endpoint
  covers first-time setup/recovery. Production keeps genuine email
  verification — the preview mode is disabled by default and asserted
  off by tests. See [`docs/AUTHENTICATION.md`](docs/AUTHENTICATION.md).
- **Foundation still intact.** The public root is the minimal entry
  screen; the whole product wears the official brand palette —
  off-white `#EFEFEF`, lemon-lime `#E8FF40`, deep green `#203627`, sky
  blue `#9DC4D5` — gated by a WCAG contrast check
  (`npm run check:contrast`). The Template Library, the eight-step
  onboarding wizard and the Stage 02 account foundation (verified
  email, sign-in, recovery, RLS on every user table) all continue to
  work unchanged.

**Product language:** Day = Scene · Week = Episode · ~90 days =
Season. Details in [`docs/SEASONS.md`](docs/SEASONS.md) and
[`docs/PLANNING-ENGINE.md`](docs/PLANNING-ENGINE.md).

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router) + React 19, strict TypeScript |
| Styling | Tailwind CSS v4 + design-token layer (`src/app/globals.css`) |
| 3D world | React Three Fiber 9 + three.js r188 (client-only dynamic import; see `docs/IMMERSIVE-EXPERIENCE.md`) |
| Fonts | Nunito (body), Montserrat (display) via `next/font` |
| Database / Auth / Storage | Supabase (free tier, RLS as permission boundary) |
| Email | Supabase Auth emails (templates in `docs/SUPABASE-SETUP.md`); Resend boundary prepared |
| Payments | Paystack (server-side boundary, verified webhooks) |
| AI | DeepSeek API (server-side, credit-metered) |
| Deployment | Vercel · Source control: GitHub |

No VPS, Docker or Kubernetes — infrastructure stays lean and portable.

## Quickstart

```bash
npm install
cp .env.example .env.local   # leave values empty until credentials exist
npm run dev                  # http://localhost:3000
```

The app builds and runs with **all environment variables empty**: the
landing page renders, and any integration call raises a descriptive
`EnvVarMissingError` naming exactly what is missing. With Supabase
credentials present, registration → email verification → sign-in →
profile editing all work end to end.

**Full Supabase setup (project, migrations, email templates,
redirect URLs):** see [`docs/SUPABASE-SETUP.md`](docs/SUPABASE-SETUP.md).

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server (Turbopack) |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint (next/core-web-vitals + TypeScript) |
| `npm run typecheck` | `tsc --noEmit` strict check |
| `npm test` | Vitest unit tests |
| `npm run db:test` | Apply migrations to a real PostgreSQL and assert schema, RLS and privilege behaviours (executable harness; requires any PostgreSQL 15+) |
| `node scripts/contrast-check.mjs` | Verify every token contrast pair in both themes (WCAG AA) |

## Access without email infrastructure (preview mode)

For the owner's private preview environment only:

```bash
# .env.local (or the Vercel preview project) — NEVER in production
YEP_PREVIEW_ACCESS_ENABLED=true
YEP_PREVIEW_ACCESS_SECRET=$(openssl rand -hex 32)
```

Then register normally at `/register` (any six digits complete the
clearly-labelled preview verification step), or bootstrap an account
from a terminal:

```bash
curl -X POST "https://<preview-url>/api/preview/bootstrap" \
  -H "content-type: application/json" \
  -H "x-yep-preview-secret: $YEP_PREVIEW_ACCESS_SECRET" \
  -d '{"displayName":"Your Name","email":"you@example.com","password":"Chosen1Password"}'
```

Both variables unset (the default) keeps production authentication
exactly as before. Full walkthrough, guarantees and disabling
instructions: [`docs/AUTHENTICATION.md`](docs/AUTHENTICATION.md).

## Accounts & data model (this release)

- **Auth flows:** registration (+ email verification, resend with
  rate-limit handling), login (generic, enumeration-safe errors),
  logout, password recovery and reset (cross-browser-safe email links),
  persistent sessions via secure httpOnly cookies maintained in
  `src/proxy.ts`. New users are directed into onboarding and returned
  to their saved step; completed users go straight to Now Playing.
- **Tables** (`supabase/migrations/0001_user_foundation.sql`,
  `0002_private_storage_buckets.sql`, `0003_onboarding.sql`,
  `0004_template_library.sql`, `0005_season_planning_engine.sql`):
  `user_profiles`, `user_preferences`, `user_onboarding`,
  `user_subscriptions`, `user_roles`, `user_activity_log`,
  `template_favourites`, `user_template_selections`, plus the Stage 07
  planning engine — `seasons`, `season_milestones`,
  `season_activities`, `activity_outcomes`, `activity_waiting_on`,
  `season_changes`, `daily_scenes`, `weekly_reviews`,
  `timeline_events` — UUID keys, foreign keys to `auth.users` with
  deliberate cascades, indexes and check constraints.
- **Onboarding:** `user_onboarding` stores the wizard's saved step and
  answers (RLS: own row only, `completed_at` fenced from clients);
  `complete_user_onboarding()` is the single trusted path to flip the
  fenced `user_profiles.onboarding_completed` flag. See
  [`docs/ONBOARDING.md`](docs/ONBOARDING.md).
- **RLS everywhere:** every table is locked to `auth.uid()`; profile
  column grants fence `account_status`/`onboarding_completed`/audit
  fields; roles and subscriptions have **no client write path** at all;
  activity history is append-only through a security-definer function.
- **Storage:** private `avatars` (2 MB images) and `evidence`
  (10 MB, for future progress proof) buckets; objects must live under
  the owner's uid folder; rendering goes through short-lived signed
  URLs.
- Every security claim above is asserted by the executable harness in
  `npm run db:test` — not by inspection.

## Environment variables

All names are registered in `src/lib/env.ts`; see `.env.example` for the
annotated list (Supabase URL/anon/service keys, `DEEPSEEK_API_KEY`,
`RESEND_API_KEY` + `EMAIL_FROM`, `PAYSTACK_SECRET_KEY` + currency,
`NEXT_PUBLIC_SITE_URL`). Only `NEXT_PUBLIC_*` values reach the browser;
every secret is read lazily inside `server-only` modules.

## Architecture

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full picture:
folder map, the 20 product modules and their future homes, the auth
model, the data model, the secrets discipline, error strategy, security
model and portability notes. Binding product rules live in
[`docs/product-rules.md`](docs/product-rules.md); architectural
decisions are recorded in [`docs/decisions/`](docs/decisions/).

```
src/
├── app/            # route groups: (marketing) · (auth) · (onboarding) · (application) · auth/ handlers
├── components/     # ui/ (25+ primitives) · theme/ (provider, toggles) · layout/ (headers, footer)
├── config/         # product identity strings, navigation model
├── features/       # auth/ + onboarding/ + settings/ + design-system/ feature components
├── lib/            # boundaries: supabase/ · ai/ · email/ · payments/ · auth/ · validation/ · theme.ts
├── server/         # server-side business logic (auth session, actions, onboarding, services)
└── types/          # shared cross-cutting types
supabase/           # migrations/ (versioned SQL) · tests/ (executable RLS harness)
tests/              # Vitest unit tests (lib + server + features + ui)
docs/               # architecture, onboarding, design system, product rules, decisions, Supabase setup
```

## Design system (this release)

The full rulebook is [`docs/design-system.md`](docs/design-system.md);
the living reference is **`/design-system`** in the running app (every
token, component and product pattern in both themes).

- **Tokens first:** semantic CSS custom properties (`--ink`, `--surface`,
  `--accent-strong`, `--duration-standard`, …) exposed to Tailwind via
  `@theme inline`; components never hard-code values.
- **Theming:** light, dark and system — applied before first paint
  (no flash), persisted per device, synced to `user_preferences` for
  signed-in users, with an in-app reduced-motion preference.
- **Component library:** buttons (6 variants + icon-only), bento cards
  (standard/featured/quiet + composition parts), the full form family
  (text, password, textarea, select, checkbox, radio, switch, date,
  search), badges, status indicators, progress bar/ring, alerts, toasts,
  skeletons, empty/error states, tooltips, dropdown menus, native
  dialogs + confirmations, tabs, pagination, avatars, dividers.
- **Accessibility:** keyboard-complete interactions, visible focus,
  announced errors, status never colour-alone, WCAG AA contrast enforced
  automatically in both themes.
- **Icons:** lucide-react only — one family, no sparkle icons.
- **Provisional palette:** colour values remain accessibility-verified
  placeholders pending the official brand palette — see
  [ADR-0002](docs/decisions/0002-provisional-design-tokens.md) and
  [ADR-0004](docs/decisions/0004-lucide-native-dialog-tailwind-merge.md).

## Deployment

Vercel with the Next.js preset; push to `main` deploys. Set environment
variables in the Vercel project dashboard when credentials arrive —
never in the repo. Add each deployment origin to the Supabase redirect
URL allow-list (see `docs/SUPABASE-SETUP.md`).

## Security baseline

- Secrets exist only server-side, enforced by `server-only` import
  guards; `.env*` is git-ignored (`.env.example` holds empty values).
- Supabase RLS is the data permission boundary; the service-role client
  is reserved for trusted admin jobs.
- Identity is always derived from the verified session
  (`requireUser()`), never from browser-supplied ids.
- `?next=` redirects are validated against same-origin internal paths
  only; login/recovery responses never confirm whether an email exists.
- Paystack webhooks are verified (HMAC-SHA512, constant-time) against
  the raw body before any parsing.
- Input validation runs at every trust boundary with shared Zod schemas
  (`src/lib/validation/`).
