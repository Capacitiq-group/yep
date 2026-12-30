# Yep — Myself, Personalisation & Settings (Workstream 3)

Myself (`/app/myself`) is the user's personal area — identity, the way
Yep presents itself, notifications, privacy and account management. It
is deliberately **not** an admin panel: no tables of other users, no
system toggles, nothing the product does not actually do. Every control
shown either works or says plainly why it is reserved.

The guiding rule: **a setting that does not change anything must not
exist.** Each preference below has a concrete, observable effect, and
each is persisted to the user's `user_preferences` row so it follows
the account across refreshes, sessions and devices.

---

## 1. Where things live

| Path | Purpose |
| --- | --- |
| `src/app/(application)/app/myself/page.tsx` | The Myself page (`/app/myself`) — all sections, anchor-linked |
| `src/features/settings/components/profile-form.tsx` | Personal information (display name, username, bio, locale) |
| `src/features/settings/components/appearance-form.tsx` | Appearance & experience preferences |
| `src/features/settings/components/notifications-form.tsx` | Reminder rhythm (honest about delivery channels) |
| `src/features/settings/components/delete-account-control.tsx` | Confirm-phrase dialog for account deletion |
| `src/features/settings/experience.ts` | Shared helpers: density, landing, date styles, `formatUserDate` |
| `src/server/auth/profile-service.ts` | Profile + preferences reads/updates (RLS-scoped) |
| `src/server/auth/settings-actions.ts` | Server actions for profile & preference writes |
| `src/server/auth/account-service.ts` | Real account deletion via the admin boundary |
| `src/server/auth/account-actions.ts` | `deleteAccountAction` (session-derived identity) |
| `src/server/my/export.ts` | Personal data export builder |
| `src/app/api/my/data/route.ts` | `GET /api/my/data` — JSON download |
| `src/components/theme/sync-account-preferences.tsx` | Applies account preferences to the client engine |
| `src/lib/theme.ts` | Theme / reduced-motion / density application + storage keys |
| `src/lib/account-constants.ts` | The deletion confirmation phrase (shared client/server) |
| `supabase/migrations/0007_myself_and_preferences.sql` | `bio`, experience columns, copy-edit grant + status RPC |

## 2. Profile (personal information)

- **Avatar** — the Stage 02 upload pipeline, untouched: private
  storage bucket, owner-only RLS, short-lived signed URLs.
- **Display name** (required, ≤80), **username** (lowercase handle,
  uniqueness enforced by the database), **bio** (new in migration
  0007, optional, ≤280 — "a short introduction, not an essay"), **time
  zone** (IANA list), **country** and **preferred language**.
- Editing re-derives the user from the verified session, validates
  with the shared Zod schemas (`src/lib/validation/profile.ts`) in the
  form *and* the action, and writes only through the RLS-scoped
  service. The form shows honest success and failure states.
- The language select is honest: the interface is English today, so
  the field's hint says the choice is saved for when more languages
  arrive — it does not pretend to translate anything.
- Nothing here is published: there are no public profiles in this
  release, and the bio comment in the migration records that.

## 3. Preferences and how each one takes effect

Preferences live in the Stage 02 `user_preferences` row (extended by
migration 0007). The application chain is always the same:
**database → guarded layout read → `SyncAccountPreferences` → theme
engine → document attributes**, so the account value wins over any
device-local override while guests keep using device-local choice.

| Preference | Values | Effect |
| --- | --- | --- |
| Appearance (theme) | `system`, `light`, `dark` | `data-theme` on `<html>`; inline bootstrap paints it before React to avoid flashes |
| Reduced motion | boolean | Disables the 3D world's autonomous motion and other animations (`data-motion` attribute + CSS) |
| Content density | `spacious`, `compact` | `data-density` on `<html>` + shared spacing utilities — a real layout change, not a font-size tweak |
| Motivational messages | boolean | Hides optional encouragement copy (library header line, empty-state voices) when off |
| Informational prompts | boolean | Hides in-app hints (e.g. the email-verification reminder in Myself) when off |
| Default landing | `now`, `seasons`, `templates` | `/app` redirects to the chosen destination via `resolveLandingPath`; old links keep working |
| Date presentation | `day_month_year`, `month_day_year`, `iso` | Honoured by `formatUserDate` everywhere dates render (copies list, member since, Seasons) |
| Reminder settings | structured JSON | Saved real preference data (enabled flag, rhythm) shown back in the Notifications form |

Persistence is server-side: the form posts a server action that
validates with Zod and updates the user's own row. There is no
localStorage shadow copy to drift out of sync — a signed-in user sees
the same choices on every device, and guests (theme only) use the
Stage 03 device-local engine unchanged.

## 4. Notifications (honest scope)

The notifications section saves real, useful data — whether reminders
are enabled, the user's scheduling style and weekly review day — and
says plainly that **email and push delivery arrive with a later
stage**. Nothing pretends to control channels that do not exist yet.

## 5. Privacy & my data

- **What data Yep holds and who can see it** is stated in plain
  language: row-level security on every table, no public profiles or
  feeds, no third-party data sharing, avatar in a private bucket.
- **Export is real**, not promised: `GET /api/my/data` (session
  required, 401 JSON otherwise) downloads a complete JSON snapshot —
  account, profile, preferences, favourites, personalised template
  copies and Season summaries with honest counts. It is an
  `attachment` response with `cache-control: no-store`, filename
  stamped with the export date. The builder (`buildMyDataExport`)
  contains only rows the user owns, contains no credentials or tokens,
  and is unit-tested for shape and ownership.
- Deeper per-item visibility controls are explicitly deferred "until
  features could make data visible to others" — they are not faked.
- No RLS policy was weakened: migration 0007 only *adds* an owner
  update policy and column grants (profile `bio`, preference columns,
  copy content columns). Every new grant is a narrow, owner-scoped
  addition; audit/status columns stay closed.

## 6. Account management

- **Sign out** — the existing Stage 02 session button, embedded in the
  Account section.
- **Email & verification** — displayed read-only with a verification
  prompt when applicable (respecting the informational-prompts
  preference).
- **Member since / account status / time zone** — shown as facts from
  the real profile row.
- **Delete account** — real deletion, guarded step by step:
  1. the dialog requires typing the exact phrase (case and surrounding
     whitespace tolerated, anything else refused — the same
     normalisation in the client check and the service);
  2. the server action re-derives identity from the session, never
     from the browser;
  3. `deleteOwnAccount` removes the avatar object through the user's
     own RLS-scoped session, then deletes the auth user through the
     **service-role admin client** — used for exactly this one call,
     never for reading data;
  4. the database cascade (all Yep tables hang off the auth user) does
     the rest in one database-level operation, and the session is
     signed out locally afterwards;
  5. when the admin backend is not configured on a deployment, the
     control says so and nothing is deleted — an honest refusal, never
     a fake success.
- **No second authentication system**: no competing login, register or
  password flow was built. Password changes remain the existing
  sign-in flow's responsibility, as stated in the privacy section.

## 7. Reserved sections (stated, not faked)

Subscription (plans, AI credits, billing) and Help & support are shown
as honest reserved states — descriptive copy, no dead controls, no
pretence of features that do not exist.

## 8. Testing

| Suite | Covers |
| --- | --- |
| `tests/server/myself-preferences.test.ts` | preference updates: validation, persistence, RLS scoping |
| `tests/server/account-and-export.test.ts` | deletion phrase gate, admin-boundary honesty, export shape & ownership |
| `tests/lib/experience.test.ts` | density/landing/date-style helpers and `formatUserDate` |
| `tests/lib/validation/schemas.test.ts` | extended profile & preference Zod schemas |

## 9. Known limitations

- **Interface language is English only**; the language preference is
  stored for a future localisation stage and does not translate
  anything yet.
- **Reminders are stored but not delivered** — no email/push channel
  exists in this stage, and the UI says so.
- **Password change** is delegated to the existing auth flow; there is
  no in-product password form.
- **Account deletion requires the admin (service-role) configuration**
  on the deployment; without it the control refuses honestly. In
  temporary simulated-access environments (another workstream's
  deliverable) the admin backend may not be present, in which case
  deletion is unavailable rather than faked.
- **Deep privacy controls** (per-item visibility, granular sharing)
  are deferred until features could make data visible to others.
