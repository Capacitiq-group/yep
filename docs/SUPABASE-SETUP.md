# Supabase setup guide — Stage 02 (accounts & database foundation)

This stage ships a complete, migration-defined database and a real
Supabase Auth integration. The application builds and runs **without**
credentials (public pages render; auth routes honestly report
"service not configured"), but registration, login and profiles become
live the moment you complete the steps below.

No credentials are invented in this repository — everything below must
come from your own Supabase project.

---

## 1. Create the Supabase project

1. Go to [supabase.com](https://supabase.com) → **New project**.
2. Choose a name (e.g. `yep`), a strong database password, and the
   region closest to your users.
3. Free tier is sufficient for development and staging.

## 2. Apply the migrations

Six migrations ship with the product and must be applied in order:

| Migration | Contents |
| --- | --- |
| `0001_user_foundation.sql` | `user_profiles`, `user_preferences`, `user_subscriptions`, `user_roles`, `user_activity_log`; enums, indexes, triggers, RLS policies, column grants, `log_user_activity()` |
| `0002_private_storage_buckets.sql` | private `avatars` (≤ 2 MB, JPG/PNG/WebP) and `evidence` (≤ 10 MB, images + PDF) buckets with owner-scoped policies |
| `0003_onboarding.sql` | Stage 05: `user_onboarding` (save-and-resume wizard state) + `complete_user_onboarding()` SECURITY DEFINER RPC |
| `0004_template_library.sql` | Stage 06: `template_favourites` + `user_template_selections` (personalised template copies), RLS, column grants |
| `0005_season_planning_engine.sql` | Stage 07: `seasons`, `season_milestones`, `season_activities`, `activity_outcomes`, `activity_waiting_on`, `season_changes`, `daily_scenes`, `weekly_reviews`, `timeline_events`; enums, indexes, RLS, column grants, the `mark_template_selection_converted()` SECURITY DEFINER RPC and the duplicate-submission guard |
| `0006_first_run_experience.sql` | Stage 08: `user_onboarding.first_focus_title`/`_outcome` + 1–8 step range; the `create_season_with_content()` SECURITY DEFINER RPC (transactional Season + milestones + activities + selection conversion); the `seasons_one_conversion_per_selection_idx` unique index; release-not-delete repair of duplicate selection links |

**Option A — Supabase CLI (recommended):**

```bash
npm install -g supabase          # once
supabase login
supabase link --project-ref "$SUPABASE_PROJECT_ID"
supabase db push                 # applies supabase/migrations/*.sql in order
```

**Option B — Dashboard SQL editor:** open SQL Editor → paste the full
contents of `0001_user_foundation.sql` → Run. Repeat for
`0002_private_storage_buckets.sql` through
`0006_first_run_experience.sql`.

After applying, generate the typed database client:

```bash
npx supabase gen types typescript \
  --project-id "$SUPABASE_PROJECT_ID" \
  --schema public > src/lib/supabase/database.types.ts
```

(The committed `database.types.ts` mirrors the migrations by hand
until this step is run; regenerating is then the source of truth.)

## 3. Fill in environment variables

Project Settings → API gives you the URL and keys:

```bash
cp .env.example .env.local
```

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://<project-ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon / publishable key>
SUPABASE_SERVICE_ROLE_KEY=<service-role key>   # server-side only
NEXT_PUBLIC_SITE_URL=http://localhost:3000     # or your deployment URL
```

Restart `npm run dev`. The service-role key is used only by
`src/lib/supabase/admin.ts` (server-only, build-time guarded) and is
never needed for the Stage 02 flows.

## 4. Configure Auth (Dashboard → Authentication)

### URL configuration

| Setting | Value |
| --- | --- |
| Site URL | `http://localhost:3000` for dev; your production URL for prod |
| Redirect URLs allow-list | `http://localhost:3000/**` plus each deployment origin (e.g. `https://yep.vercel.app/**`) |

### Email templates (important)

Email links must survive being opened in a **different browser or mail
client**. Use the `{{ .TokenHash }}` template variant, which is
self-contained and does not depend on a PKCE verifier cookie:

**Confirm signup** template body (keep the default styles, replace the link):

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=signup">
  Verify email
</a>
```

**Reset password** template body:

```html
<a href="{{ .SiteURL }}/auth/confirm?token_hash={{ .TokenHash }}&type=recovery">
  Reset password
</a>
```

Both routes live in the app: `/auth/confirm` (token exchange) and
`/auth/callback` (same-browser code exchange, still supported).

### SMTP

The built-in Supabase SMTP is rate-limited and meant for testing. For
production, bring your own SMTP (Supabase → Authentication → SMTP) —
Resend's SMTP or an equivalent. The `RESEND_API_KEY` integration
boundary already exists in `src/lib/email/` for the later stage that
sends product emails; verification/recovery emails are sent by Supabase
itself.

## 5. Verify the database (optional but recommended)

The migrations and every RLS claim are verified by an executable test
suite (`supabase/tests/run-local-tests.mjs`, 88 assertions). Two ways to
run it:

**Against a local PostgreSQL (no Docker, no Supabase project needed):**

```bash
npm run db:test        # uses the built-in Supabase stub + throwaway DB
```

Defaults to a server on the unix socket `/tmp:5433` as user `postgres`;
override with `YEP_DB_TEST_HOST`, `YEP_DB_TEST_PORT`, `YEP_DB_TEST_USER`.

**Against your real project** (runs the same assertions with fresh
UUIDs and cleans up after itself):

```bash
YEP_DB_TEST_REMOTE=1 \
DATABASE_URL="postgresql://postgres:<password>@<host>:5432/postgres" \
  node supabase/tests/run-local-tests.mjs
```

The connection string is under Project Settings → Database → Connection
string → URI. Never commit it.

## 6. Post-setup checklist

- [ ] Migrations applied (`supabase db push` or SQL editor)
- [ ] `database.types.ts` regenerated
- [ ] `.env.local` filled; app restarts cleanly
- [ ] Redirect URLs allow-listed
- [ ] Confirm-signup and reset-password templates switched to `{{ .TokenHash }}`
- [ ] Register → receive email → verify → land in `/app` works end to end
- [ ] Forgot password → reset → sign in with new password works
- [ ] `npm run db:test` passes (local or remote mode)

## Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| "Service not configured" alert | `.env.local` missing/blank → fill and restart |
| Verification link "isn't valid" | Link already used, or template still uses `{{ .ConfirmationURL }}` → switch to `{{ .TokenHash }}` |
| "link has expired" | Supabase OTP expiry default is short; request a fresh link. Adjust Authentication → Rate Limits / OTP expiry if needed |
| Emails never arrive | Default SMTP limits or spam folder; configure custom SMTP |
| RLS errors in server logs | Migrations not applied, or applied out of order |
