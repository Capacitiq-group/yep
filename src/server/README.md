# Server-side business logic

Home for Yep's server-side services — the business layer that route
handlers, server actions and server components call into.

Conventions (enforced from the first service onward):

- Services are plain async functions. No React, no HTTP concepts — they
  take typed arguments and return typed results (or throw the shared
  error classes from `@/lib/errors`).
- Authorisation and permission checks happen here and in database RLS,
  never only in the UI. Client-side restrictions are never the only
  security control.
- Every service that changes a plan, journey or record must respect the
  product rules in `docs/product-rules.md` (user approval for meaningful
  plan changes, no silent overwrites of historical progress, no invented
  achievements).
- Cross-cutting vendors (Supabase, DeepSeek, Resend, Paystack) are
  reached through the boundaries in `src/lib/*`, never directly from
  services.

Nothing lives here yet by design — services are created with the stages
that own them. Suggested subfolders when they appear:

- `src/server/services/` — feature services (seasons, progress, credits…)
- `src/server/admin/` — privileged administration operations
