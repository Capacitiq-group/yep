# ADR-0002: Provisional design tokens pending the official palette

- **Status:** Accepted (Stage 01); structure confirmed and extended in Stage 03
- **Date:** 2026-12-28

> **Stage 03 update:** the token structure shipped here proved stable.
> The theme switch (light/dark/system) is now live, the dark values are
> verified by `scripts/contrast-check.mjs`, and new roles (warning,
> info, divider, elevated surface, muted ink, accent/danger contrast)
> were added without renaming anything. The palette remains the
> provisional, accessibility-verified set; the product owner's exact
> brand values can still replace values-only, per the original decision.

## Context

The product direction specifies Nunito and Montserrat, bento layouts,
rounded cards and a list of prohibited aesthetics (gradients, sparkle
icons, washed-out eyebrows, glassmorphism), but the official brand
palette has not been supplied yet. The instruction is to not invent
replacement brand colours *when the original references are available*
— they are not available at this stage, yet the foundations stage must
deliver a working design-token structure.

## Decision

Ship a **provisional, accessibility-verified palette** in
`src/app/globals.css`:

- Warm paper canvas (`#faf7f2`), white surfaces, deep warm ink
  (`#241d17`).
- Ember accent (`#c2410c` / `#9a3412` for text and buttons), progress
  green (`#0e7a5f`), danger red (`#b3261e`).
- Every foreground/background pair used by components was checked with
  the WCAG contrast formula and passes AA (most pass AAA). A matching
  dark-theme token set is defined but not yet togglable.

The token *structure* (names, roles, light/dark split, Tailwind
mapping) is considered stable; when the product owner supplies the
official palette, only values change — no component or utility is
renamed.

## Consequences

- Components reference semantic tokens (`bg-surface`, `text-ink`) and
  never raw hex values, so the palette swap is a values-only change.
- The provisional palette must not be presented externally as the brand
  identity; marketing surfaces are placeholder-only until then.
