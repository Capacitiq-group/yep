# 0011 — Experience preferences that really apply, and editable personalised copies

- **Status:** Accepted (Parallel Workstream 3)
- **Builds on:** [0002 provisional design tokens](0002-provisional-design-tokens.md), [0005 brand palette](0005-brand-palette.md), [0006 template library data](0006-template-library-data.md), [0007 seasons planning engine](0007-seasons-planning-engine.md)

## Context

Workstream 3 (Myself, personalisation, Template Library refinement)
needs experience preferences that **actually change something** — not
a settings page of dead toggles — and personalised template copies
that can be edited after saving, without weakening anything Stage 07/08
built around the selection lifecycle. Meanwhile three workstreams
develop in parallel, so every change must stay inside its lane and
compose with the others through existing contracts.

## Decision

1. **Every preference ships with its effect.** No preference is stored
   unless something observable consumes it:
   - theme, reduced motion and density flow through one chain —
     database → guarded layout → `SyncAccountPreferences` → theme
     engine → `data-*` attributes on `<html>`;
   - motivational messages / informational prompts gate optional
     copy in real components;
   - default landing redirects `/app` through `resolveLandingPath`;
   - date presentation is honoured by the shared `formatUserDate`
     helper wherever dates render.
   A preference that could not be wired up (e.g. interface language)
   stays an honestly-labelled saved value, not a fake control.
2. **Server-side persistence only.** Preferences live in the Stage 02
   `user_preferences` row (migration 0007 adds the experience
   columns). No localStorage shadow state for signed-in users — the
   account is the single source of truth across devices; guests keep
   the Stage 03 device-local engine untouched.
3. **Copy editing is content-only.** Migration 0007 grants UPDATE on
   the copy's *content columns* (`plan_name`, `desired_outcome`,
   `planning_frequency`, `target_date`, `milestones`, `activities`)
   and deliberately withholds identity (`user_id`), origin
   (`template_id`, `template_name_snapshot`), lifecycle (`status`) and
   audit columns. A copy can never change owner, origin or state from
   the browser; the service additionally refuses edits to converted
   copies and re-validates kept ids against the original template.
4. **Status transitions stay behind the SECURITY DEFINER RPC**
   (`set_template_selection_status`, JWT identity). Selected ⇄
   dismissed is reversible product behaviour, but it still goes
   through the same trust model as conversion: the database function
   — not a client-writable column — decides what may change.
5. **Account deletion is real and narrow.** One service-role admin
   call (delete the authenticated user), reached only through the
   typed confirmation phrase; everything else is the existing
   database cascade. The admin client never reads data. If the admin
   backend is not configured, the feature refuses honestly.
6. **Workstream isolation.** No visual-state engine, no navigation
   system, no authentication system and no Season-creation logic was
   rebuilt here: Workstream 3 consumes the shared design tokens, the
   existing `appNavItems`, the Stage 02 auth/session services and the
   Stage 08 transactional creation RPC as-is. Database additions are
   additive (one column, five columns with defaults, one grant, one
   policy, one function) so parallel migrations compose cleanly.

## Consequences

- The settings page cannot promise more than it does — reserved
  sections state their reservation (honesty over polish).
- A converted copy is intentionally frozen: editing happens in the
  Season, which is the live document; the copy keeps its historical
  snapshot.
- Exports (`/api/my/data`) can honestly claim completeness because
  every read is the same RLS-scoped service the app itself uses.
