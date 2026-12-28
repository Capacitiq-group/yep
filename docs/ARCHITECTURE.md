# Yep — Architecture

Status: **Stage 01 — Foundations**. This document describes what exists
today and the conventions every later stage must follow.

## 1. System at a glance

```
Browser (React 19 / Next.js App Router)
  │  pages & client components — never hold secrets
  ▼
Next.js on Vercel (Node runtime)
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
| `src/app/` | Routes, layouts, error/loading/not-found states. Route handlers under `src/app/api/` when the first API surface appears. |
| `src/components/ui/` | Reusable presentational components (Button, Card, Badge, Container). State-complete: hover, focus, pressed, disabled, loading. |
| `src/components/layout/` | Layout chrome (site header, footer). App-shell chrome joins with the first authenticated screens. |
| `src/config/` | Product identity strings and navigation models. |
| `src/lib/supabase/` | Browser, server (anon + cookies) and admin (service-role) clients; generated database types. |
| `src/lib/ai/` | DeepSeek boundary. Credit metering wraps calls here — never beside them. |
| `src/lib/email/` | Resend boundary. |
| `src/lib/payments/` | Paystack boundary + webhook signature verification. |
| `src/lib/env.ts` | Environment variable registry + safe accessors. |
| `src/lib/errors.ts` | Shared error classes (`EnvVarMissingError`, `IntegrationError`). |
| `src/lib/utils/` | Small helpers (`cn`). |
| `src/lib/validation/` | Input schemas (introduced with the first forms). |
| `src/server/` | Server-side business logic (see `src/server/README.md`). |
| `src/types/` | Cross-cutting shared types (`Result`, helpers). Domain types arrive with their owning stages. |
| `supabase/` | SQL migrations (`migrations/`) and Supabase notes. |
| `tests/` | Vitest unit tests + shared stubs. |
| `docs/` | Architecture, product rules, decision records. |

## 3. Module map (product modules → architectural homes)

The twenty product modules and where their code will live. Directories
are created when a module's stage begins — empty scaffolds are
intentionally avoided.

| # | Module | Home |
| --- | --- | --- |
| 1 | Onboarding | `src/features/onboarding` + `src/app/(onboarding)` |
| 2 | Template Library | `src/features/templates` + `src/app/templates` |
| 3 | Goal Understanding & Plan Building | `src/features/planning` + `src/lib/ai` (DeepSeek) |
| 4 | Seasons & Milestones | `src/features/seasons` + `supabase/migrations` |
| 5 | Now Playing / Today's Scene | `src/features/today` + `src/app/today` |
| 6 | Progress Recording | `src/features/progress` |
| 7 | Detour | `src/features/detour` |
| 8 | Plot Twist | `src/features/plot-twist` |
| 9 | Waiting Room | `src/features/waiting-room` |
| 10 | Weekly Episode Review | `src/features/weekly-review` |
| 11 | Timeline of Proof / My Story | `src/features/story` |
| 12 | Comeback & Graceful Consistency | `src/features/comeback` |
| 13 | Personal Insights | `src/features/insights` |
| 14 | AI assistance & credit management | `src/features/ai-credits` + `src/lib/ai` |
| 15 | Subscriptions & payments | `src/features/billing` + `src/lib/payments` + `src/app/api/webhooks/paystack` |
| 16 | Help Centre & support tickets | `src/features/support` |
| 17 | Administration | `src/app/admin` + `src/server/admin` |
| 18 | Notifications & preferences | `src/features/notifications` |
| 19 | Profiles & personal settings | `src/features/settings` |
| 20 | Future widget support | Public API surface under `src/app/api/` (contract-first) |

## 4. Environment & secrets discipline

- All variable names are registered in `src/lib/env.ts`.
- Secrets are read **lazily at call time** inside `server-only` modules,
  so the app builds, boots and renders without credentials, and any
  missing configuration surfaces as a descriptive
  `EnvVarMissingError` naming the variable.
- Only `NEXT_PUBLIC_*` values may reach the browser; the anon key is
  public by design and protected by RLS. The service-role key, DeepSeek,
  Resend and Paystack keys are server-side only — enforced by the
  `server-only` import guard at build time.
- `.env.local` is git-ignored; `.env.example` documents every variable.

## 5. Error handling strategy

- Boundaries raise `IntegrationError` (vendor failures) and
  `EnvVarMissingError` (configuration); both carry integration name and
  HTTP status where applicable.
- Services return `Result<T>` for expected business failures; thrown
  errors are reserved for exceptional states.
- UI states required everywhere: loading, empty, error, disabled —
  components in `src/components/ui/` already implement the full
  interaction-state standard.

## 6. Product rules with architectural consequences

See `docs/product-rules.md` for the full list. Highlights that shape
code: AI credits are consumed only by real DeepSeek calls (metered in
`src/lib/ai`); manual features never depend on AI availability;
historical progress is append-only in spirit — updates require user
approval; completed vs partial activity states are always
distinguishable; inactivity never erases records.

## 7. Security model

1. **RLS is the permission boundary.** Every user table gets RLS scoped
   to `auth.uid()`; service-role access is restricted to trusted admin
   jobs via `src/lib/supabase/admin.ts`.
2. **Server-side authorisation.** Permission checks live in services
   and route handlers; client-side UI restrictions are never the only
   control.
3. **Webhook integrity.** Paystack webhooks are verified against the
   raw body with HMAC-SHA512 in constant time before parsing.
4. **No secrets in the repo.** `.env*` is git-ignored (except
   `.env.example`, which holds empty values only).
5. **Input validation** happens at trust boundaries; the validation
   module fills in with the first forms.

## 8. Testing strategy

- Unit tests (Vitest) cover boundaries and pure logic: env handling,
  vendor clients (missing-config + happy paths with mocked `fetch`),
  signature verification, shared utils. Run with `npm test`.
- `npm run typecheck`, `npm run lint`, `npm run build` gate every
  stage.
- Browser-based checks cover rendered output and interaction states
  where tooling allows; limitations are reported honestly.

## 9. Portability

The stack is chosen to stay replaceable: business logic is
framework-plain (async functions), vendors are wrapped behind
`src/lib/*` boundaries with typed interfaces, and money/credits flow
only through those boundaries. Swapping DeepSeek for another LLM, or
self-hosting Postgres instead of Supabase, touches one folder per
concern — not the application.
