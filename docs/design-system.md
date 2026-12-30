# Yep design system

One coherent visual language for every Yep screen. This document is the
rulebook; the gated `/design-system` route in the running app is the
living reference showing every token and component in both themes.

- **Status:** Active (Stage 06 brand refresh; originally Stage 03)
- **Reference page:** `/design-system` — developer documentation, NOT
  part of the public product. It renders a 404 unless enabled with
  `YEP_ENABLE_DESIGN_SYSTEM=true` (or `next dev` locally), and no
  public surface links to it. Ordinary users are never shown
  development documentation.
- **Token source of truth:** `src/app/globals.css`
- **Brand decision:** [ADR-0005](decisions/0005-brand-palette.md)
- **Contrast governance:** `npm run check:contrast`
  (`scripts/check-contrast.mjs`)

---

## 1. Design principles

1. **Alive, human, grounded.** Off-white surfaces, deep-green ink,
   lemon-lime accents, rounded bento cards. The product should feel
   optimistic and welcoming — never corporate, generic-AI, gamified or
   noisy.
2. **Tokens only.** Components consume semantic tokens
   (`bg-surface`, `text-ink`, `rounded-card`); raw hex values appear in
   exactly one file (`globals.css`).
3. **Honest feedback.** Nothing claims success before it happened.
   Loading states show while work runs; errors offer recovery.
4. **Restrained motion.** Motion only where it clarifies a state
   change; reduced-motion is honoured from the system and in-app.
5. **Accessibility is a component property**, not a retrofit —
   keyboard support, focus visibility, announced errors and
   non-colour status cues are built into the primitives.

### Non-negotiable prohibitions

- No gradients, no glassmorphism, no sparkle icons, no AI decoration.
- No washed-out (pale) eyebrow labels — eyebrows are bold and
  AA-contrast (`text-ink-secondary` minimum, `accent-strong` on
  featured surfaces).
- No excessive shadows, no pill-button-everything, no random
  illustrations, no decorative emoji.
- No dashboards for their own sake; no card-per-paragraph boxes.

## 2. Colour system

### Tokens (light / dark are separate values, never inversions)

| Role | Token | Utility example |
| --- | --- | --- |
| Primary brand / accent | `--accent`, `--accent-strong`, `--accent-strong-hover` | `text-accent-strong`, `bg-accent-strong` |
| Accent fills | `--accent-soft`, `--accent-border` | `bg-accent-soft` |
| Label on accent/danger fills | `--accent-contrast`, `--danger-contrast` | `text-accent-contrast` |
| Main background | `--canvas` | `bg-canvas` |
| Secondary background | `--surface-muted` | `bg-surface-muted` |
| Card background | `--surface` | `bg-surface` |
| Elevated surface | `--surface-elevated` | `bg-surface-elevated` |
| Primary text | `--ink` | `text-ink` |
| Secondary text | `--ink-secondary` | `text-ink-secondary` |
| Muted text | `--ink-muted` | `text-ink-muted` |
| Border / strong border | `--border`, `--border-strong` | `border-border-strong` |
| Divider (in-card hairlines) | `--divider` | `border-divider` |
| Success | `--positive`, `--positive-soft` | `text-positive` |
| Warning | `--warning`, `--warning-soft` | `text-warning` |
| Error | `--danger`, `--danger-hover`, `--danger-soft` | `bg-danger` |
| Information | `--info`, `--info-soft` | `text-info` |
| Focus indicator | `--ring` | `ring-ring` |

The values are the **official brand palette** (ADR-0005, Stage 06):

| Colour | Hex | Role |
| --- | --- | --- |
| Off-white | `#EFEFEF` | Main light surfaces and backgrounds |
| Lemon-lime | `#E8FF40` | Primary highlights and selected accents |
| Deep green | `#203627` | Dark foundation, text and dark-mode surfaces |
| Sky blue | `#9DC4D5` | Supporting colour, secondary surfaces (`--sky`, `--sky-soft`, `--sky-border`) |

Beige, rust, terracotta, brown, burnt orange and unapproved golds are
**prohibited brand colours** — the contrast gate keeps the old values
on a banned list. Dark mode sits on a deep-green foundation (canvas
`#182420`, surface `#203627`, elevated `#27402F`), never pure black.
Primary buttons are lemon-lime with deep-green labels
(`bg-accent text-accent-contrast`); accent *text* on light surfaces
uses the readable deep-green `--accent-strong` because lime itself
cannot carry text on off-white.

### Contrast governance

`scripts/check-contrast.mjs` parses both scopes of `globals.css` and
verifies every real foreground/background pair the system renders
(4.5:1 for text, 3:1 for focus rings, borders and inputs, per WCAG
1.4.11's "identified by a text label" boundary rule). It exits
non-zero on failure — run it after any palette change:

```bash
npm run check:contrast
```

Dark-theme button fills are light, so their labels use the dark ink
via `--accent-contrast` / `--danger-contrast` instead of hardcoded
white; the check enforces this.

## 3. Typography

Fonts load through `next/font/google` (self-hosted, `display: swap`,
automatic fallback metrics) as CSS variables:

- **Nunito** (`--font-nunito`) — body, descriptions, navigation, form
  labels, buttons, supporting text.
- **Montserrat** (`--font-display`) — selected headings, important
  metrics, editorial emphasis. `font-display` applies it.

| Role | Spec | Usage |
| --- | --- | --- |
| Display heading | Montserrat 800, `text-display` (clamp 2.5–3.75rem) | Hero only |
| Page heading | Montserrat 800, `text-h1` | One per page |
| Section heading | Montserrat 800, `text-h2` | Section titles |
| Card heading | Montserrat 700, `text-h3` | Card titles |
| Body | Nunito 400, `text-base` / 1.6 | Paragraphs |
| Supporting | Nunito 400, `text-[0.9375rem]` / `text-sm` | Secondary copy |
| Caption | Nunito 400, `text-caption` (0.75rem) | Timestamps, fine print |
| Eyebrow | `.eyebrow` — Nunito 700 caps | Meta labels (never pale) |
| Form label | Nunito 700, `text-sm` | `Field` component |
| Button | Nunito 700, sm/md/lg | `Button` component |
| Data label | `.data-label` — Nunito 700 caps | Metric labels |
| Data value | `.data-value` — Montserrat 800 tabular | Metrics |

## 4. Spacing, shape, elevation, layout

- **Spacing:** the Tailwind 4px scale. Semantic aliases in
  `globals.css`: `--grid-gap: 1rem`, `--space-card: 1.5rem`,
  `--space-card-lg: 2rem`, `--space-section: 4rem` (6rem on sm+).
- **Radius:** `--radius-sm` 0.5rem, `--radius-md` 0.75rem (aliased by
  `--radius-input` / `--radius-button`), `--radius-lg` 1rem,
  `--radius-card` 1.25rem, `--radius-pill` 999px.
- **Elevation (sparing):** `shadow-card` resting, `shadow-lift`
  interactive hover, `shadow-dialog` overlays. Nothing else floats.
- **Layout:** content max `72rem` (`Container`), narrow forms `42rem`,
  header height `4rem`, sidebar width `16rem` (reserved for the app
  shell). Breakpoints follow Tailwind defaults: `sm` 640, `md` 768,
  `lg` 1024, `xl` 1280 — mobile-first everywhere.

## 5. Motion

Three durations and one easing curve, all tokens:

| Token | Value | Used for |
| --- | --- | --- |
| `--duration-fast` | 150ms | Hover colours, tooltips, small toggles |
| `--duration-standard` | 200ms | Buttons, inputs, card lift, dialog entrance |
| `--duration-slow` | 320ms | Progress fills, page-level changes |
| `--ease-out-soft` | cubic-bezier(0.2, 0.8, 0.2, 1) | Everything |

Rules:

- In components prefer the token utilities
  (`duration-(--duration-standard) ease-out-soft`), plus
  `motion-safe:` for anything that moves more than colour.
- `prefers-reduced-motion: reduce` (media query) **and** the in-app
  reduced-motion preference (`data-motion="reduced"` on `<html>`) both
  collapse animation and transition durations to ~0.
- Never: constant movement, bouncing, floating decorations, animated
  backgrounds, motion that distracts from tasks.

## 6. Theming

- **Resolution:** inline bootstrap script (`src/lib/theme.ts`) reads
  the persisted preference (localStorage `yep-theme`:
  `light|dark|system`) before first paint — no flash of the wrong
  theme. `system` follows `prefers-color-scheme` via CSS `:root`
  defaults plus `[data-theme="dark"]` overrides.
- **Context:** `ThemeProvider` exposes `{ preference, resolvedTheme,
  setPreference, reducedMotion, setReducedMotion }`. DOM attributes
  (`data-theme`, `data-motion`) are the actual style switches.
- **Persistence:** guests → device localStorage; signed-in users →
  `user_preferences.theme` (Stage 02 column), applied by
  `SyncAccountPreferences` in the guarded app shell, saved by the
  settings form (the theme switcher is a real form field) and mirrored
  instantly by the header toggle through `saveThemeAction`.
- **Rule:** themes are semantic tokens — never invert colours, never
  branch component styles by theme.

## 7. Component library (`src/components/ui/`)

All primitives share: rounded tokens, focus-visible ring, ≥40px touch
targets, disabled + loading states, and no colour-only status.

| Component | File | Notes |
| --- | --- | --- |
| `Button` / `buttonStyles` | `button.tsx` | Variants: primary, secondary, tertiary, outline, danger (`ghost` = deprecated alias). Sizes sm/md/lg. `loading` shows a spinner and disables. |
| `IconButton` | `button.tsx` | Icon-only; `aria-label` enforced by types. |
| `Card`, `CardBody`, `CardHeader`, `CardFooter` | `card.tsx` | Tones: `default`, `featured` (one per view), `quiet`. `interactive` = restrained hover. |
| `MetricCard` | `metric-card.tsx` | `.data-label` + `.data-value` composition. |
| `Field` | `field.tsx` | Label + control + hint + error, aria-wired. |
| `Input`, `PasswordInput`, `Select`, `Checkbox` | `input.tsx` | Shared `controlStyles` export. |
| `Textarea` | `textarea.tsx` | Vertical resize only. |
| `Switch` | `switch.tsx` | Styled native checkbox — keeps `name`/`on` semantics. |
| `RadioGroup`, `RadioOption` | `radio-group.tsx` | Native fieldset/radios. |
| `DateInput` | `date-input.tsx` | Native `type="date"`. |
| `SearchInput` | `search-input.tsx` | Icon + optional clear button. |
| `Alert` | `alert.tsx` | error / success / warning / info. |
| `Badge` | `badge.tsx` | neutral, accent, positive, warning, danger, info, outline. |
| `StatusIndicator` | `status-indicator.tsx` | Dot + text label (never colour alone). |
| `ProgressBar`, `ProgressRing` | `progress.tsx` | Clamped, labelled, animated by `--duration-slow`. |
| `Tooltip` | `tooltip.tsx` | Hover + focus, Escape hides, 250ms delay. |
| `DropdownMenu` | `dropdown-menu.tsx` | ARIA menu pattern, full keyboard support. |
| `Dialog`, `ConfirmDialog` | `dialog.tsx` | Native `<dialog>`; destructive actions confirm first. |
| `Tabs` | `tabs.tsx` | Roving tabindex, arrows/Home/End. |
| `Divider`, `DividerVertical` | `divider.tsx` | `--divider` hairlines. |
| `Avatar` | `avatar.tsx` | sm/md/lg/xl, initials fallback, signed-URL `img`. |
| `Skeleton`, `SkeletonText` | `skeleton.tsx` | Wrap in `aria-busy` + sr-only text. |
| `ToastProvider`, `useToast` | `toast.tsx` | Auto-dismiss 5s (6.5s errors), pause on hover, aria-live. |
| `EmptyState`, `ErrorState` | `empty-state.tsx` | Action is a rendered node (server-safe). |
| `Pagination` | `pagination.tsx` | `onPageChange` or `hrefFor`; ellipsis window. |
| `Container` | `container.tsx` | 72rem content width. |
| `ThemeToggle`, `ThemeSwitcher` | `../theme/theme-toggle.tsx` | Header cycle control; segmented form field. |

### Feedback standard

- **Forms** → inline `Alert` (persistent record of the outcome).
- **Async, non-form events** (header toggles, background failures) →
  `useToast().notify(...)`.
- **Never** show success before the operation actually succeeded;
  `loading` on buttons and honest pending states everywhere.
- **Destructive actions** (`danger` variant) must confirm via
  `ConfirmDialog` first.

## 8. Iconography

Single family: **lucide-react** (ADR-0004). Consistent 24px grid and
2px stroke; interface sizes 15–22px. Icons support text labels, never
replace them; every icon-only control carries `aria-label`; decorative
icons are `aria-hidden`. **Sparkle icons are prohibited** — never use
`Sparkles` or any AI decoration to represent intelligence.

## 9. Responsive design

Mobile-first; layout transforms rather than shrinks:

- Grids: 1 column → `sm:grid-cols-2` → `lg:grid-cols-4` for bento
  sections; cards keep readable proportions.
- Navigation: full header on desktop; primary nav is intentionally
  empty until product stages populate it (`config/navigation.ts`).
- Forms: full width on mobile, `max-w-md/narrow` columns on desktop.
- Touch targets ≥40px everywhere (44px+ for md/lg controls).
- No horizontal scrolling by design; dialogs become
  `calc(100vw - 2rem)` on small screens.

## 10. Accessibility standard

- Semantic HTML first; interactive elements are real controls.
- Visible focus: 2px `--ring` outline with offset on everything.
- Dialogs: native focus trap, labelled (`aria-labelledby`), Escape
  closes, focus restored.
- Menus/tabs/pagination follow the WAI-ARIA keyboard patterns.
- Errors use `role="alert"`; async outcomes use polite live regions.
- Status = icon/dot + text; never colour alone.
- Reduced motion honoured at system and in-app level.
- Text scales with user settings; contrast is automated (Section 2).

## 11. Product patterns (for future stages)

Compositions built only from library primitives — demonstrated on
`/design-system#patterns`:

- **Season Story:** featured season card (badge, meta line,
  ProgressBar, milestone list with icon cues); timeline entries as dot
  + label + timestamp lists; finale = featured card with a single
  deliberate action.
- **Today's Scene:** featured next-move card, one primary action plus
  a quiet alternative; daily progress via `ProgressRing`.
- **Progress:** completion = `positive` status + ring; partial =
  ProgressBar; history = quiet lists; never blur "done" and "started".
- **Detour / Plot Twist:** old state struck through in `ink-muted`,
  proposed state bold, approve/keep buttons, confirm dialog before
  anything commits.
- **Waiting Room:** `warning` badge + StatusIndicator for elapsed
  waiting, follow-up as a secondary button; blocked never looks failed.
- **Template Library:** outline category badges, `interactive` preview
  cards, `positive` "Selected" badge; browsing must never hint at cost.

## 12. Governance

- New colours/spacing/typography go through `globals.css` tokens —
  never inline values, never a new hard-coded size in a component.
- New components live in `src/components/ui/`, consume tokens, adopt
  the interaction-state standard, and get a section on
  `/design-system` plus an entry in this document.
- Run the quality gate before committing: `npm run lint`,
  `npm run typecheck`, `npm run test`, `npm run check:contrast`,
  `npm run build`, and a real browser pass over `/design-system` in
  light and dark themes at mobile/desktop widths.

## 13. The 3D world (Stage 09)

The immersive environment in `src/features/world/` extends this system
into three dimensions under the same rules:

- **Tokens first.** The scene reads its colours live from
  `globals.css` (`--canvas`, `--sky`, `--accent`, `--accent-strong`,
  `--ink`, `--ink-secondary`, `--positive`, `--warning`, `--info`) via
  `useWorldPalette`, so light and dark themes stay exact and the
  contrast gate keeps governing the shared values. Terrain/foliage
  tones are documented tints of the brand deep green (the ADR-0005
  "tints and shades" family), not new brand colours; the contrast gate
  does not apply to shaded 3D geometry (no text), but the palette
  comment in `use-world-palette.ts` records every value's provenance.
- **Brand prohibitions hold.** No gradients, no glassmorphism, no
  sparkle decoration — the world is flat-shaded, art-directed and
  calm; NoToneMapping keeps the lemon-lime accent true.
- **Motion rules hold.** Ambient animation (cloud drift, pulse rings,
  floating marker) is gentle, meaningful, and fully collapsed under
  the system or in-app reduced-motion preference.
- **UI over the world is normal UI.** Chips, panels, the object guide
  and the fallback use the standard library components and tokens —
  the 3D canvas is the only custom visual layer, and everything the
  user reads or clicks is regular DOM.
- Reference harness: `/world-preview` (gated like this page, synthetic
  fixtures only). Full details:
  [`docs/IMMERSIVE-EXPERIENCE.md`](IMMERSIVE-EXPERIENCE.md).
