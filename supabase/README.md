# Supabase

Database migrations and Supabase-specific configuration live here.

- `migrations/` — ordered SQL migrations. The first migration lands with
  the stage that introduces the first tables (Seasons & Milestones
  data model). Migrations are immutable history: never edit an applied
  migration, always add a new one.
- Every user-facing table gets Row Level Security enabled with policies
  scoped to `auth.uid()`. RLS is the primary permission boundary;
  application code must not be the only thing standing between users
  and other users' data.
- Storage buckets (evidence files) are private by default; access goes
  through signed URLs or owner-scoped policies.
- Database types are generated into
  `src/lib/supabase/database.types.ts` (placeholder until the first
  migration exists).
