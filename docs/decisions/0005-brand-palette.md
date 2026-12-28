# 0005 — The approved Yep brand palette

- **Status:** Accepted (Stage 06)
- **Supersedes:** the provisional palette of [0002](0002-provisional-design-tokens.md)
- **Applies to:** every surface of the product — public entry, auth,
  onboarding, application shell, Template Library, all future stages

## Context

Stage 01 shipped an accessibility-verified but explicitly *provisional*
warm palette (warm paper canvas, ember accent). The product owner has
since supplied the official brand palette. The old values read as
beige/rust/orange/brown and made the product look like a development
project; the public entry experience also exposed internal
design-system content, compounding the impression.

## Decision

The Yep palette is exactly four core colours:

| Colour | Hex | Role |
| --- | --- | --- |
| Off-white | `#EFEFEF` | Main light surfaces and backgrounds |
| Lemon-lime | `#E8FF40` | Primary highlights and selected accents |
| Deep green | `#203627` | Main dark foundation, text and dark-mode surfaces |
| Sky blue | `#9DC4D5` | Supporting colour, selected visual accents and secondary surfaces |

Semantics of the token system are unchanged — only values moved (the
token structure from Stage 03 held, as designed):

- **Light theme:** off-white canvas, white cards, deep-green ink,
  lime as the primary accent (primary buttons are lime with deep-green
  labels), a readable dark-green accent text token for links and
  tertiary controls, soft lime washes for chips and active states.
- **Dark theme:** a deep-green *foundation* (canvas `#182420`, surface
  `#203627`, elevated `#27402F` — shades of the brand green, never pure
  black), off-white ink, lime accents kept restrained, sky blue as the
  supporting/info family.
- **Status colours** (success/warning/error/info) exist only for
  genuine system feedback and are never brand colours. Warning moved
  off the old brown-orange to a restrained amber used sparingly; info
  joined the sky-blue family.
- **Shadows and scrims** moved from brown-tinted to deep-green-tinted
  in light mode.

## Rules enforced from this decision

1. **Prohibited brand colours:** beige, rust, terracotta, brown,
   burnt orange, unapproved gold/yellow-orange, purple AI gradients,
   any new "major" brand colour. Tints and shades of the four core
   colours are part of the palette; the six semantic categories stay
   visually distinct through icon + copy, never through ad-hoc colours.
2. **No gradients anywhere. Flat colour only.
3. **Typography unchanged:** Nunito (body) + Montserrat (display).
   No font replacement without a clear technical reason.
4. **Contrast is a gate, not a wish:** `npm run check:contrast`
   (`scripts/check-contrast.mjs`) computes WCAG ratios for every
   foreground/background pair the system renders (AA for text, 3:1 for
   focus rings, borders and inputs) and fails the shell when a value
   regresses. It runs on every palette change.
5. **Public product, not a development showcase:** internal stage
   numbering, the design-system reference and stack details never
   appear in user-facing chrome. Developer documentation stays in the
   repository (`docs/`, the gated `/design-system` route).

## Consequences

- `globals.css` values changed; token names, utilities and components
  did not — no component rewrites were needed beyond the primary
  button variant (lime fill instead of accent-strong fill).
- The favicon and `theme-color` viewport values adopt the brand
  colours.
- The old provisional palette is recorded in the contrast gate's
  prohibited list so it cannot quietly return.
- Dark mode is a first-class brand expression (deep green foundation),
  not an inversion of light mode.

## Verification

- `npm run check:contrast` — all pairs pass (light and dark).
- `tests/ui/brand-and-entry.test.ts` — token-level guardrails.
- Visual QA of entry, auth, onboarding, shell and library in both
  themes at 375/390/768/1024/1440 (see the Stage 06 report).
