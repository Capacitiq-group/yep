# 0008 — Private preview access mode

- **Status:** Accepted (Stage 07)
- **Builds on:** [0001 tech stack](0001-tech-stack.md)

## Context

The owner must use the real application now, but Resend, a custom
domain and production email delivery are not ready. Any acceptable
mechanism must keep genuine Supabase Auth identities/sessions, never
weaken production authentication, never create a public bypass, and
must also work on Vercel preview deployments (which run production
optimisations, so `NODE_ENV` is not a usable switch).

## Decision

1. **Explicit dual-variable gate** (`YEP_PREVIEW_ACCESS_ENABLED=true`
   AND `YEP_PREVIEW_ACCESS_SECRET`), read server-side only via
   `src/lib/preview-access.ts`. Disabled by default; failing closed.
2. **Preview registration uses the admin API server-side:** the account
   is created as a real, email-confirmed Supabase Auth user, then the
   ordinary anon client signs the user in (real session cookies). No
   custom password storage, no localStorage, no shared account.
3. **The six-digit verification step is kept as a clearly-labelled
   simulation** (any six digits) and its action refuses when the gate
   is off — asserted by tests, including the production default.
4. **First-time setup / recovery via a secret-gated endpoint**
   (`POST /api/preview/bootstrap`): 404 when disabled, timing-safe
   secret comparison, validated input, creates-or-confirms the owner's
   own account, never signs anyone in, never echoes secrets.
5. **Production is untouched:** both variables unset keep genuine email
   verification as the only activation path.

## Consequences

- The owner can register, verify, onboard and build Seasons immediately
  in the preview environment.
- Existing preview accounts are ordinary accounts — disabling the mode
  later changes nothing for them.
- The mechanism is temporary scaffolding and documented as such in
  `docs/AUTHENTICATION.md`.
