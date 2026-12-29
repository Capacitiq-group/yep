# Yep — Authentication (Stage 07 update)

Yep runs on **Supabase Auth, email + password, only**. Every identity is
a genuine `auth.users` row; every session is a real, httpOnly-cookie
session maintained by `src/proxy.ts`; every permission boundary is Row
Level Security. There is no mock auth, no custom password storage and no
localStorage accounts anywhere in the product.

This document covers the complete auth model, plus the **private
development/preview access mode** (Stage 07, Part A) that lets the owner
use the real application immediately — without Resend, a custom domain
or real email delivery — while production authentication remains fully
intact.

---

## 1. The normal (production) flows

| Flow | Route | Notes |
| --- | --- | --- |
| Register | `/register` | Supabase `signUp` → verification email → `/auth/confirm?token_hash=…` exchange → onboarding |
| Verify email | `/verify-email` | Instruction hub + resend form; success state after the link exchange |
| Sign in | `/login` | Enumeration-safe errors; lands on the saved onboarding step or `/app/now` |
| Sign out | account menu | `signOut` + activity log |
| Forgot password | `/forgot-password` | Recovery email → `/auth/confirm?type=recovery` → `/reset-password` |
| Email link exchange | `/auth/confirm`, `/auth/callback` | Cross-browser (`token_hash`) and same-browser (`code`) paths |

Registration duplicate handling is the documented exception to
enumeration safety (users need the guidance; see
`src/lib/auth/errors.ts`).

Route protection has two layers: the **proxy** (optimistic cookie
refresh + redirects) and the **layouts/pages** (authoritative
`requireUser()`). The full redirect matrix lives in
`docs/ONBOARDING.md`.

---

## 2. Preview access mode — what it is

**Purpose:** in the authorised private preview environment only, the
owner can register, sign in and use the real application without waiting
for email infrastructure. It is **temporary development scaffolding** —
production never uses it.

**Guarantees (all enforced in code and asserted by tests):**

- **Disabled by default.** Nothing changes until BOTH environment
  variables below are set.
- **Genuine accounts.** Preview registration creates a real Supabase
  Auth user (email pre-confirmed server-side via the admin API) and then
  signs in through the ordinary anon client — real sessions, real
  cookies, real RLS. Passwords live only in Supabase Auth.
- **No public bypass.** With the variables unset (production), simulated
  verification codes are never accepted, the preview bootstrap endpoint
  answers 404, and the normal email-verification flow runs unchanged.
  Automated tests prove this (`tests/server/preview-auth.test.ts`).
- **No secrets in the browser.** The preview secret and the service-role
  key are server-side only (`server-only` import guard). No credential
  ever reaches a Client Component, a response body, or a log line.
- **No shared account.** Nothing logs visitors in as a common user; the
  owner's credentials come only from their own registration/bootstrap
  request.

### Environment variables

| Variable | Where | Meaning |
| --- | --- | --- |
| `YEP_PREVIEW_ACCESS_ENABLED` | server-side (Vercel env / `.env.local`) | Set to the exact string `true` ONLY on the authorised preview deployment |
| `YEP_PREVIEW_ACCESS_SECRET` | server-side only | A long random value (e.g. `openssl rand -hex 32`). Gates the bootstrap endpoint; its presence is required to enable the mode |

`NODE_ENV` is deliberately **not** consulted — Vercel preview
deployments run with production build settings, so the explicit flag is
the only honest switch.

### How the preview flows differ

1. **Registration** (`/register`): the server action detects preview
   mode, creates the account through the **admin client**
   (`email_confirm: true`), signs the user in with the ordinary anon
   client (genuine session cookies), and redirects to
   `/verify-email?preview=1`.
2. **Simulated verification** (`/verify-email`): a clearly labelled
   "Preview environment" screen with a polished six-digit input (paste
   support, full keyboard navigation, numeric-only, mobile-friendly).
   Any six digits are accepted — and ONLY in this mode; the action
   refuses when the flag is off. The account itself is already
   genuinely confirmed; the step exists to keep the familiar flow shape.
3. **Continue into Yep:** the action routes to the saved onboarding
   step — the wizard is never bypassed.
4. **Later logins are normal.** An already-verified preview user signs
   in at `/login` exactly like anyone else and never sees the code step
   again. Password recovery works the same as production (it needs a
   working email provider — in the preview environment, prefer keeping
   your password).

---

## 3. First-time owner setup (step by step)

### Option A — register through the UI (recommended)

1. Deploy (or run) Yep with, in the **preview environment only**:
   - `YEP_PREVIEW_ACCESS_ENABLED=true`
   - `YEP_PREVIEW_ACCESS_SECRET=<openssl rand -hex 32>`
   - your existing `NEXT_PUBLIC_SUPABASE_URL` /
     `NEXT_PUBLIC_SUPABASE_ANON_KEY` / `SUPABASE_SERVICE_ROLE_KEY`
2. Open the preview URL → **Create account** → `/register`.
3. Enter your name, your email, your chosen password.
4. On the "Preview environment" screen, enter **any six digits**.
5. You are in the real application. Complete onboarding and start using
   Yep — everything persists in Supabase.

### Option B — bootstrap from a private terminal

For headless setup or account recovery (e.g. an account created before
the mode was enabled):

```bash
curl -X POST "https://<your-preview-url>/api/preview/bootstrap" \
  -H "content-type: application/json" \
  -H "x-yep-preview-secret: $YEP_PREVIEW_ACCESS_SECRET" \
  -d '{
    "displayName": "Your Name",
    "email": "you@example.com",
    "password": "YourChosenPassword1"
  }'
```

- `201 { "ok": true, "action": "created", … }` — the account now exists
  (email confirmed). Sign in at `/login` with those credentials.
- `200 { "action": "confirmed_existing" }` — the account already
  existed; its email is now confirmed and the credentials in the request
  are now its password (recovery path).
- Missing/wrong secret → `401`. Flag off → `404` (the feature is
  invisible). The endpoint **never signs anyone in**; it only prepares
  the account.

### The Vercel setup in one table

| Environment | `YEP_PREVIEW_ACCESS_ENABLED` | `YEP_PREVIEW_ACCESS_SECRET` | Effect |
| --- | --- | --- | --- |
| Production (custom domain) | unset | unset | Genuine email verification only; bootstrap endpoint 404s |
| Authorised preview deployment | `"true"` | secret value | Preview registration + simulated six-digit verification + bootstrap |
| Any other deployment | unset | unset | Same as production |

Keep the preview deployment private (Vercel Deployment Protection or an
unshared URL) — preview mode is a convenience for the authorised
environment, not a replacement for keeping the deployment unlisted.

### Disabling preview mode

Remove both variables (or set the flag to anything other than `true`)
and redeploy. From that moment: simulated codes are rejected, the
bootstrap endpoint 404s, and existing preview-registered accounts simply
continue to work as normal accounts — they are real Supabase users.

---

## 4. Production requirements (unchanged)

- Real email verification is **required** in production: signup sends a
  Supabase Auth confirmation email and `/auth/confirm` exchanges it.
- Resend integration is **not yet configured**; no production email
  delivery has been tested. Do not assume it works until it has been
  tested end to end. (The `src/lib/email/resend.ts` boundary exists but
  Supabase Auth emails are the current sender — see
  `docs/SUPABASE-SETUP.md` for the SMTP/email-template setup.)
- Secrets (`SUPABASE_SERVICE_ROLE_KEY`, `YEP_PREVIEW_ACCESS_SECRET`) are
  server-side only, read lazily at call time, never serialised.
- The database enforces what the UI cannot: RLS on every user table,
  append-only audit/log tables, SECURITY DEFINER functions for
  privileged writes.

## 5. Where the code lives

| Path | Purpose |
| --- | --- |
| `src/lib/preview-access.ts` | The gate: `isPreviewAccessEnabled()`, timing-safe `previewSecretMatches()` |
| `src/server/auth/actions.ts` | `registerAction` preview branch (admin-create + real sign-in) |
| `src/server/auth/preview-actions.ts` | `verifyPreviewCodeAction` (six-digit simulation, fails closed) |
| `src/app/api/preview/bootstrap/route.ts` | Secret-gated owner bootstrap endpoint |
| `src/features/auth/components/preview-verification-form.tsx` | The six-digit UI (paste/keyboard/mobile) |
| `tests/lib/preview-access.test.ts` | Gate unit tests (defaults, flag parsing, timing-safe compare) |
| `tests/server/preview-auth.test.ts` | Registration, verification and bootstrap behaviour incl. production-bypass rejection |
