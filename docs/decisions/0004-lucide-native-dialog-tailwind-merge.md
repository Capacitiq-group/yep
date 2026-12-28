# ADR-0004: Lucide icon family, native dialog, and tailwind-merge in `cn`

- **Status:** Accepted (Stage 03)
- **Date:** 2026-12-28

## Context

Stage 03 builds the reusable component library. Three dependency
decisions were forced by real requirements rather than convenience:

1. **Icon family.** The brief names one consistent family, preferably
   Lucide. Hand-rolled inline SVGs (Stage 01–02 style) do not scale to
   a product-wide icon set and invite inconsistency.
2. **Dialog accessibility.** Dialogs need focus trapping, Escape
   handling, background inertness and focus restoration. Rewriting
   that correctly is error-prone; a headless-UI dependency would add
   a large abstraction for behaviour the platform already ships.
3. **Class conflicts.** Stage 03 introduces variant APIs (`Card`
   tones, button sizes) that callers override with plain utilities
   (`bg-accent-soft` on a card). With the dependency-free `cn`, the
   winner depended on generated CSS order — exactly the situation the
   Stage 01 `cn` comment reserved tailwind-merge for.

## Decision

- Add **`lucide-react`** as the single icon family (tree-shakeable,
  consistent 24px/2px grid). All inline decorative SVGs are replaced
  except the loading spinner (motion, not an icon).
- Dialogs wrap the **native `<dialog>` element** — platform focus
  management, Escape-to-close and inert background, no headless
  library. Custom behaviour (label wiring, footer actions,
  confirmation) is a thin React wrapper.
- Add **`tailwind-merge`** inside `cn()` with an extension registering
  the Yep token utilities (`rounded-card/input/button/pill`,
  `ease-out-soft`), so later utilities win predictably.

## Consequences

- One icon import path; sparkle icons are structurally absent and
  prohibited by review.
- Dialog behaviour matches the platform contract on every browser;
  `dialog::backdrop` styling lives in `globals.css` tokens.
- Class collisions resolve deterministically; the last class wins.
  New token utilities that join an existing group (radii, easing)
  must be registered in `src/lib/utils/cn.ts` — noted in
  docs/design-system.md §12.
- Total new runtime dependencies in Stage 03: `lucide-react`,
  `tailwind-merge`, both MIT and framework-agnostic.
