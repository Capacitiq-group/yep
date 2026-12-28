# Supabase

Database migrations and Supabase-specific configuration live here.

- `migrations/` — ordered SQL migrations. Applied via `supabase db push`
  or the Dashboard SQL editor (see `docs/SUPABASE-SETUP.md`). Migrations
  are immutable history: never edit an applied migration, always add a
  new one.
  - `0001_user_foundation.sql` — user profiles, preferences,
    subscriptions, roles, activity log; enums, indexes, the
    new-account trigger, `log_user_activity()`, RLS policies and
    column-level grants.
  - `0002_private_storage_buckets.sql` — private `avatars` and
    `evidence` buckets with owner-scoped policies.
- `tests/` — executable verification of the migrations:
  - `supabase-stub.sql` emulates the Supabase environment (auth.users,
    auth.uid(), storage, anon/authenticated/service_role roles,
    Supabase-style default privileges) on a plain PostgreSQL server.
  - `run-local-tests.mjs` applies the stub + migrations into a
    throwaway database and asserts 88 security behaviours: RLS
    scoping, cross-user access denials, privilege-escalation blocks,
    append-only activity history, FK cascades and storage ownership.
    Run with `npm run db:test`, or point it at a real project with
    `YEP_DB_TEST_REMOTE=1` + `DATABASE_URL`.
- Every user-facing table gets Row Level Security enabled with policies
  scoped to `auth.uid()`. RLS is the primary permission boundary;
  application code must not be the only thing standing between users
  and other users' data. Privileged writes (roles, subscriptions,
  activity inserts) exist ONLY as service-role operations or
  security-definer functions — never as client policies.
- Storage buckets are private by default; access goes through
  owner-scoped policies and signed URLs. Object names must live under a
  first-level folder named after the owner's uid.
- Database types are generated into `src/lib/supabase/database.types.ts`
  (hand-mirrored until the project exists; regenerate with
  `supabase gen types typescript --project-id "$SUPABASE_PROJECT_ID"
  --schema public > src/lib/supabase/database.types.ts`).
