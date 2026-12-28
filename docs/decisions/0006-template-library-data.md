# 0006 — Template Library: seed-data catalogue, RLS-backed favourites and selections

- **Status:** Accepted (Stage 06)
- **Builds on:** [0001 tech stack](0001-tech-stack.md), migration conventions from Stage 02/05

## Context

Stage 06 must deliver a curated template catalogue (definitions with
real starting content), persistent per-user favourites, and a saved
personalisation handoff for Stage 07 — without introducing a CMS, a
plan-building engine, or unnecessary tables.

## Decision

1. **Template definitions are version-controlled seed data**
   (`src/features/templates/data/templates.ts`), rendered by the app.
   Not database rows: content is reviewed in PRs, identical across
   environments, and — decisively — **there is no client write path to
   definitions**, so a user can never modify the shared template
   through their personal plan. No CMS.
2. **Only two tables are added** (migration `0004`), both user-owned
   under the established RLS conventions (`auth.uid()` policies,
   cascade on account deletion, blanket grants revoked then earned
   back column-by-column):
   - `template_favourites` — composite PK `(user_id, template_id)`;
     select/insert/delete grants only (a favourite is a set
     membership, not an editable record).
   - `user_template_selections` — the personalised copy: name,
     outcome, rhythm, target date, kept milestone/activity ids, plus
     `template_name_snapshot` (so a selection stays meaningful even if
     the catalogue evolves). `status` is a closed lifecycle
     (`selected` → `converted`/`dismissed`); **update grants are
     deliberately withheld** — Stage 07's plan engine will own the
     lifecycle transition through a server-side path, the same way
     onboarding completion is decided by its SECURITY DEFINER RPC.
3. **Selections are the Stage 07 contract.** "Use this template"
   saves an honest, validated snapshot — never a fake plan, never
   fabricated progress (product rule 11). The membership validator
   (`validateSelectionBelongsToTemplate`) guarantees a selection only
   references items of its own template.
4. **Identity discipline:** both services take the user id from the
   verified session (re-derived in the actions); every query is also
   explicitly scoped `.eq("user_id", …)`. The browser never supplies
   a user id.

## Consequences

- Catalogue growth needs no migration — only the data file and tests.
- Slugs are stable API surface: never rename or reuse one (they key
  favourites and selections).
- `template_id` has no foreign key (definitions aren't rows);
  existence is validated in the service layer against the catalogue,
  and the DB CHECK constrains the shape.
- If a future stage needs authored-at-runtime templates (e.g.
  community or AI-assisted), it should add its own table — this
  catalogue remains curated product content.

## Alternatives considered

- **DB rows for definitions + seeding:** rejected — needs a seeding
  pipeline and env sync, gives the illusion of user-editable
  templates, and buys nothing for curated content.
- **Single `user_templates` table doubling as favourites + selections:**
  rejected — different lifecycles (set membership vs. document) would
  fight over columns and statuses.
