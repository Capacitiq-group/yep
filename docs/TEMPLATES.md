# Yep — Template Library (Stage 06)

The Template Library helps people who don't know where to start. A
template is a **starting point, not a commitment**: a user browses real
starting content, previews exactly what it contains, favourites what
looks promising, and — when they choose to use one — personalises
**their own copy**. The shared template is never modified by anyone
through the product.

Browsing and personalising templates never consumes AI credits
(product rule 2): the entire library is served from version-controlled
seed data with no AI calls anywhere in the flow.

---

## 1. Where things live

| Path | Purpose |
| --- | --- |
| `src/features/templates/types.ts` | Domain types (`TemplateDefinition`, categories, milestones, activities) |
| `src/features/templates/data/categories.ts` | The six categories (name, description, Lucide icon) |
| `src/features/templates/data/templates.ts` | **The catalogue** — curated seed data |
| `src/features/templates/library.ts` | Pure helpers: lookup, filtering, featured, recently-added, structure counts |
| `src/features/templates/components/` | `TemplateCard`, `CategoryFilter`, `TemplateSearch`, `FavouriteButton`, `BuildYourOwnCard`, `PersonaliseForm`, `EditCopyForm`, `SelectionStatusControl` |
| `src/app/(application)/app/templates/page.tsx` | The library (`/app/templates`) — browsing, search, filters, My personalised copies |
| `src/app/(application)/app/templates/[slug]/page.tsx` | Template preview (`/app/templates/<slug>`) |
| `src/app/(application)/app/templates/[slug]/use/page.tsx` | Personalisation (`/app/templates/<slug>/use`) |
| `src/app/(application)/app/templates/copies/[id]/page.tsx` | Edit one of your own personalised copies (`/app/templates/copies/<id>`) |
| `src/lib/validation/templates.ts` | Shared Zod schemas (client UX + server security) |
| `src/server/templates/service.ts` | Favourites + saved selections (Supabase, RLS-scoped) |
| `src/server/templates/actions.ts` | Server actions: `toggleFavouriteAction`, `saveTemplateSelectionAction` |
| `supabase/migrations/0004_template_library.sql` | `template_favourites` + `user_template_selections` (RLS) |
| `supabase/migrations/0007_myself_and_preferences.sql` | Editable copy content columns + `set_template_selection_status()` RPC (Workstream 3) |
| `scripts/check-contrast.mjs` | Palette contrast gate (also covers the library's tokens) |

## 2. Template data architecture

**Definitions are seed data, not database rows.** The catalogue is
version-controlled with the product:

- no CMS to run, no tables to seed, no sync drift between environments;
- there is **no client write path** to template definitions — the
  "original template can never be modified by a user" rule holds by
  construction;
- review changes to template content in pull requests like any code.

**Only two things are stored in the database**, both user-owned:

| Table | Row | Notes |
| --- | --- | --- |
| `template_favourites` | (user_id, template_id) | PK makes favourites idempotent; delete on un-favourite |
| `user_template_selections` | one personalised copy per "use" | the Stage 07 handoff (below) |

Both tables enable RLS with `user_id = auth.uid()` policies; the
service layer additionally scopes every query with an explicit
`.eq("user_id", …)` and derives identity from the verified session
(never from client data).

### Template definition shape

```ts
interface TemplateDefinition {
  slug: string;              // stable machine id — keys favourites/selections
  name: string;
  categoryId: TemplateCategoryId; // one of the six categories
  purpose: string;           // one-liner (cards)
  description: string;       // full paragraph (preview)
  outcome: string;           // what the user works towards
  milestones: { id, title, description }[];
  activities: { id, title, milestoneId }[];
  suggestedDuration: string | null;   // a suggestion, NEVER a deadline
  suggestedDurationWeeks: number | null;
  addedAt: string;           // ISO date — drives "recently added"
  featured: boolean;         // drives the featured rail
}
```

## 3. How to add a template

1. Append a new object to `templates` in
   `src/features/templates/data/templates.ts`. Every entry needs real,
   usable content: ≥3 milestones, ≥4 activities with honest titles,
   a purpose, a description and an outcome. **Empty cards to pad the
   catalogue are prohibited** — the catalogue tests
   (`tests/features/templates-catalogue.test.ts`) enforce this at CI.
2. Pick a slug matching `^[a-z0-9]+(-[a-z0-9]+)*$` (max 80 chars) and
   never reuse or rename an existing slug — it keys favourites and
   saved selections.
3. Set `addedAt` to today (drives "recently added") and `featured`
   sparingly (featured = the library's short list of well-worn paths).
4. Run `npm run typecheck && npm test`. The catalogue tests validate
   uniqueness, category membership, milestone/activity references and
   the no-deadline copy rule.

If a new category were ever needed, extend
`src/features/templates/data/categories.ts` and
`TemplateCategoryId` (types) — the DB constraints do not enumerate
template ids, so no migration is required for catalogue growth.

## 4. Browsing experience (`/app/templates`)

- **Search** (`TemplateSearch`): a labelled, debounced search box that
  writes `?q=` to the URL; matching covers name, purpose and
  description. Server-filtered, shareable, refresh-safe.
- **Category filter** (`CategoryFilter`): link chips that write
  `?category=`; the active chip is marked with `aria-current` (state
  never relies on colour alone).
- **Rails**: Your favourites (when non-empty) → Featured → Recently
  added (top 4 by `addedAt`) → The full library. With any filter active
  the page shows a single results list plus an empty state with a
  clear-filters action.
- **Template cards** communicate: name, category chip (sky-blue
  treatment — distinct icon per category, consistent chip pattern),
  purpose, the outcome ("Towards: …"), and a structure indicator
  (one lime segment per milestone, capped at 6, plus honest
  "N milestones · M activities" counts).
- **Build Your Own** is always visible — templates help people start,
  they must never restrict choices. Because the plan-building engine
  ships in Stage 07, the card says so honestly and links to Now
  Playing; it does not pretend to create a plan.

## 5. Preview (`/app/templates/<slug>`)

The preview shows everything needed to choose with confidence:
purpose, description, suggested outcome, suggested milestones
(numbered), suggested activities (grouped by milestone), the suggested
pace (explicitly framed as "a gentle reference, not a deadline"), and
what can be personalised. The primary action — **Use this template** —
leads to personalisation; the favourite toggle sits in the header.

## 6. Personalisation & the Stage 07 handoff

`/app/templates/<slug>/use` renders the personalisation form:

- **Name** (required, ≤120 chars), **desired outcome** (optional),
  **planning rhythm** (`daily | weekly | monthly | flexible` — same
  value set as onboarding), **target date** (optional `YYYY-MM-DD`,
  described as "not a deadline Yep will police"), and per-item
  **milestone / activity checkboxes** (all kept by default).
- Submitting runs `saveTemplateSelectionAction`, which re-derives the
  user from the session, validates with
  `templateSelectionSchema`, verifies every submitted item id belongs
  to the referenced template (`validateSelectionBelongsToTemplate`),
  and inserts into `user_template_selections`.
- On success the page shows an honest confirmation with the real next
  step: **Start your Season now** — the Stage 07 engine turns the saved
  selection into a private Season (`/app/seasons/new/template/<id>`)
  without ever touching the shared catalogue (product rule 11). The
  selection keeps its snapshot either way, and saved-but-not-yet-started
  selections surface on My Seasons and the Season chooser.

**Stage 07 contract (now fulfilled):** each selection row is a snapshot
(`template_id`, `template_name_snapshot`, `plan_name`,
`desired_outcome`, `planning_frequency`, `target_date`, `milestones[]`,
`activities[]`, `status='selected'`). The planning engine consumes
`status='selected'` rows, builds a real Season from them, and flips the
status to `'converted'` **only** through the
`mark_template_selection_converted()` SECURITY DEFINER RPC (JWT
identity, ownership enforced) — added by migration 0005. Raw client
writes to the status remain impossible: the update grant is still
withheld, mirroring how onboarding completion is decided by its RPC.

## 7. Favourites

- Toggle via `toggleFavouriteAction` (upsert / delete, idempotent).
- Persist across sessions and devices by nature of being server data.
- `FavouriteButton` is a client component with `aria-pressed`, an
  explicit label ("Save X to favourites" / "Remove X from favourites"),
  a pending spinner, and an `sr-only` live region that announces both
  the state and any honest failure — the heart never shows a saved
  state that wasn't actually saved.
- Favourites scope: users can only ever read/modify their own rows
  (RLS + explicit service scoping). Cross-user access is denied at the
  database level and the service never accepts a client-supplied user
  id.

## 8. Degradation without the migration

Until `0004_template_library.sql` is applied to the Supabase project
(see `docs/SUPABASE-SETUP.md`), the library degrades honestly:
favourites read as empty, the favourites toggle reports its failure
instead of pretending, and personalisation saves return a "Not saved"
alert. Nothing breaks; nothing fakes success.

## 9. Testing

| Suite | Covers |
| --- | --- |
| `tests/features/templates-catalogue.test.ts` | catalogue integrity, categories, filtering, recent ordering, no-deadline copy |
| `tests/lib/validation/templates.test.ts` | Zod schemas, item-membership validation |
| `tests/server/templates.test.ts` | favourites + selections services against a fake client: scoping, failure honesty, no-write-on-invalid |
| `tests/server/templates-copies.test.ts` | Workstream 3 copy lifecycle: listing, ownership, content editing, dismiss/restore RPC, recently-used derivation |
| `tests/ui/brand-and-entry.test.ts` | approved palette present, prohibited palette absent, public surfaces free of stage content, root redirect wiring |

Live database behaviour (RLS, constraints, cascade) is asserted by the
SQL harness sections in `supabase/tests/run-local-tests.mjs`; run it
against a real project with `YEP_DB_TEST_REMOTE=1` and `DATABASE_URL`.

---

## 10. Editing personalised copies (Workstream 3)

A saved copy is the user's own document, so they can go back and edit
it — without ever touching the shared template the copy came from.

**Where:** the library's "My personalised copies" section lists every
selection row (newest first, real statuses) with **Edit copy** and —
for converted rows — **View in My Seasons**. The editor lives at
`/app/templates/copies/<id>` and reuses the same field set as
personalisation: name, desired outcome, planning rhythm, target date
and the milestone/activity checkboxes.

**Rules that keep the data honest** (`updateTemplateSelection` in
`src/server/templates/service.ts`):

- Ownership first: the read is scoped to the session user, so another
  user's copy id simply "does not exist" — the same answer for foreign
  and missing rows.
- **Converted copies are frozen.** A copy that became a Season was
  snapshotted into that Season; editing it here would quietly desync
  the two, so the service refuses and points at the Season. The edit
  page renders the same explanation instead of a form that would fail.
- Every milestone/activity id is re-validated against the ORIGINAL
  template (`validateSelectionBelongsToTemplate`) — kept ids may only
  ever be that template's ids; orphans are rejected, never invented.
- A blank plan name can never reach the write (fail-closed guard in
  the service, on top of the shared Zod schema).
- The write payload contains **content columns only** — `user_id`,
  `template_id` and `status` are not part of it at all, matching the
  migration-0007 column grant, which deliberately excludes identity,
  origin and lifecycle. A copy can never silently change owner, origin
  or state from the browser.

**Status transitions** (`selected ⇄ dismissed`, reversible; converted
is frozen) run exclusively through the `set_template_selection_status()`
SECURITY DEFINER RPC (migration 0007): JWT identity, ownership
verified, foreign selections refused (`P0002`), converted copies
refused (`P0001`), other states rejected (`22023`). The UI exposes it
via `SelectionStatusControl` ("Dismiss" / "Restore"), and dismissed
copies stay visible in the copies list with an honest note that
nothing was deleted.

## 11. Recently used (Workstream 3)

The library derives a "Recently used" rail from real selection rows:
`listRecentlyUsedTemplateIds` orders the user's copies newest-first,
deduplicates by template id and drops ids no longer present in the
catalogue. It is derived data — never a second record of "what you
did" — and shows nothing when the user has no copies.
