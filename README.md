# Yep.

> ChatGPT answers when you ask. **Yep shows up and keeps your story going.**
>
> _When life changes, your plan changes with it._

Yep is an intelligent personal progress platform: it turns ambitions into
living journeys, offers practical daily guidance, adapts plans when
circumstances change, and documents genuine progress. Users are the main
characters of their own journeys — the application never fabricates
achievements.

**Status: Stage 01 of 20 — Foundations.** This release establishes the
design system, architecture, routing, integration boundaries, quality
gates and documentation. Product screens (onboarding, template library,
seasons, etc.) arrive in the stages that own them.

## Stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 16 (App Router) + React 19, strict TypeScript |
| Styling | Tailwind CSS v4 + design-token layer (`src/app/globals.css`) |
| Fonts | Nunito (body), Montserrat (display) via `next/font` |
| Database / Auth / Storage | Supabase (free tier, RLS as permission boundary) |
| Email | Resend (server-side boundary) |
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
`EnvVarMissingError` naming exactly what is missing.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server (Turbopack) |
| `npm run build` | Production build |
| `npm start` | Serve the production build |
| `npm run lint` | ESLint (next/core-web-vitals + TypeScript) |
| `npm run typecheck` | `tsc --noEmit` strict check |
| `npm test` | Vitest unit tests |

## Environment variables

All names are registered in `src/lib/env.ts`; see `.env.example` for the
annotated list (Supabase URL/anon/service keys, `DEEPSEEK_API_KEY`,
`RESEND_API_KEY` + `EMAIL_FROM`, `PAYSTACK_SECRET_KEY` + currency,
`NEXT_PUBLIC_SITE_URL`). Only `NEXT_PUBLIC_*` values reach the browser;
every secret is read lazily inside `server-only` modules.

## Architecture

See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) for the full picture:
folder map, the 20 product modules and their future homes, the secrets
discipline, error strategy, security model and portability notes.
Binding product rules live in [`docs/product-rules.md`](docs/product-rules.md);
architectural decisions are recorded in [`docs/decisions/`](docs/decisions/).

```
src/
├── app/            # routes: landing, loading, error, not-found (features join per stage)
├── components/     # ui/ (Button, Card, Badge, Container) · layout/ (header, footer)
├── config/         # product identity strings, navigation model
├── lib/            # boundaries: supabase/ · ai/ · email/ · payments/ · env · errors
├── server/         # server-side business logic (services per stage)
└── types/          # shared cross-cutting types
supabase/           # SQL migrations (first migration lands with the data model)
tests/              # Vitest unit tests
docs/               # architecture, product rules, decision records
```

## Design foundations

- **Tokens first:** semantic CSS custom properties (`--ink`, `--surface`,
  `--accent-strong`, …) exposed to Tailwind via `@theme inline`; light
  and dark sets defined, toggle ships with settings.
- **Provisional palette:** colour values are accessibility-verified
  placeholders pending the official brand palette — see
  [ADR-0002](docs/decisions/0002-provisional-design-tokens.md).
- **Principles:** bento layouts, rounded cards, generous spacing, strong
  typography, flat colours. Prohibited: gradients, glassmorphism,
  sparkle icons, washed-out eyebrow labels, decorative animation.
- **States:** every interactive component implements default, hover,
  focus, pressed, disabled and loading; reduced motion is respected.

## Deployment

Vercel with the Next.js preset; push to `main` deploys. Set environment
variables in the Vercel project dashboard when credentials arrive —
never in the repo.

## Security baseline

- Secrets exist only server-side, enforced by `server-only` import
  guards; `.env*` is git-ignored (`.env.example` holds empty values).
- Supabase RLS is the data permission boundary; the service-role client
  is reserved for trusted admin jobs.
- Paystack webhooks are verified (HMAC-SHA512, constant-time) against
  the raw body before any parsing.
- Input validation lands at trust boundaries with the first forms.
