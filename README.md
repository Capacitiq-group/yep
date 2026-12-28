# Yep.

> ChatGPT answers when you ask. **Yep shows up and keeps your story going.**
>
> _When life changes, your plan changes with it._

Yep is an intelligent personal progress platform: it turns ambitions into
living journeys, offers practical daily guidance, adapts plans when
circumstances change, and documents genuine progress. Users are the main
characters of their own journeys — the application never fabricates
achievements.

**Status: Stage 06 of 20 — Template Library, brand correction &
public entry experience.** The public root is now a minimal, polished
entry screen (no development content anywhere user-facing), signed-in
visitors go straight to the product, and unfinished onboarding still
routs through the saved step. The whole product wears the official
brand palette — off-white `#EFEFEF`, lemon-lime `#E8FF40`, deep green
`#203627`, sky blue `#9DC4D5` — gated by a WCAG contrast check
(`npm run check:contrast`). The Template Library (`/app/templates`)
ships for real: six categories, a curated catalogue with genuine
starting content, URL-driven search and filters, full previews,
per-user favourites (RLS-backed) and an honest personalisation handoff
that Stage 07's plan builder will consume. New accounts still meet the
seven-step onboarding wizard with save-and-resume persistence and a
server-side completion fact. All of it stands on the Stage 04
application shell and the Stage 02 account foundation (registration
with verified email, sign-in, password recovery, protected routes,
profiles, preferences and Row Level Security on every user table).
Seasons, progress recording and AI assistance arrive in the stages
that own them.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router) + React 19, strict TypeScript |
| Styling | Tailwind CSS v4 + design-token layer (`src/app/globals.css`) |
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

## Accounts & data model (this release)

- **Auth flows:** registration (+ email verification, resend with
  rate-limit handling), login (generic, enumeration-safe errors),
  logout, password recovery and reset (cross-browser-safe email links),
  persistent sessions via secure httpOnly cookies maintained in
  `src/proxy.ts`. New users are directed into onboarding and returned
  to their saved step; completed users go straight to Now Playing.
- **Tables** (`supabase/migrations/0001_user_foundation.sql`,
  `0002_private_storage_buckets.sql`, `0003_onboarding.sql`):
  `user_profiles`, `user_preferences`, `user_onboarding`,
  `user_subscriptions`, `user_roles`, `user_activity_log` — UUID keys,
  foreign keys to `auth.users` with deliberate cascades, indexes and
  check constraints.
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
