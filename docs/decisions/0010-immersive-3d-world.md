# 0010 — Immersive 3D world on React Three Fiber

- **Status:** Accepted
- **Stage:** 09
- **Supersedes:** none
- **Related:** [0005 — Brand palette](0005-brand-palette.md),
  [0007 — Seasons & Planning Engine](0007-seasons-planning-engine.md),
  [IMMERSIVE-EXPERIENCE.md](../IMMERSIVE-EXPERIENCE.md)

## Context

Stage 09 directs that Now Playing become a genuinely immersive
experience: the user should feel they have entered a world that
represents their journey — real 3D depth, lighting, spatial objects and
camera work, driven by the real Season engine, not a decorated
dashboard. The constraint set is demanding:

1. **Truthfulness.** The world may never display progress the records
   don't contain; paused/waiting states must never read as completed.
2. **One source of truth.** No parallel 3D-only activity store; all
   actions must go through the existing server actions and RLS.
3. **Stack discipline.** Next.js 16 / React 19, Supabase auth, Vercel
   deployment, ordinary consumer devices, and the existing ADR-0004
   lightweight-dependency posture. One rendering stack, not several.
4. **Reliability & access.** The page must remain fully functional
   without WebGL, under reduced motion, on touch-only devices and for
   keyboard/screen-reader users.

## Decision

### 1. React Three Fiber 9 + three.js r188, client-only

`three` and `@react-three/fiber` (plus `@types/three`) are the only new
dependencies. R3F is a thin React reconciler over three.js: scenes are
declarative components and hooks — the same architecture as the rest of
the codebase — while three.js supplies the renderer (depth, lighting,
shadows, fog, frustum culling). The canvas mounts only through
`next/dynamic({ ssr: false })` inside `WorldExperience`, so the ~950 KB
world chunk is downloaded only where a world actually renders and never
affects any other route. Raw three (imperative), Babylon.js (engine
weight, weaker React fit), PlayCanvas/Unity (external tooling) and
WebGPU-first (immature mobile support) were rejected; WebGPU can be
adopted later behind the same components without touching product code.

### 2. The world is derived data — a pure mapping layer

`src/features/world/mapping.ts` turns `WorldData` (fetched by
`src/server/seasons/world.ts`, RLS-scoped, from the Season engine's own
tables) into `WorldLayout` — positions, visual states, path geometry.
It is pure and deterministic: stable ids seed stable placement; one
shared analytic height function shapes terrain, path and objects. The
honesty rules live here, in testable code: milestone visuals derive
only from real status; "you are here" is the earliest-due open step (or
next milestone, or an honest rest point) and can never run ahead of the
records; no active Season means no journey is fabricated.

### 3. Actions stay in the existing system

Context panels (non-modal, world visible) call the same server actions
as the Season workspace — `recordOutcomeAction`,
`markWaitingAction`, `resolveWaitingAction`, `detourActivityAction`,
`setMilestoneStatusAction` — then `router.refresh()`. The world has no
client-side data path and no service-role access; it cannot weaken the
security model because it owns no data at all.

### 4. The interface layer is HTML, always

The contextual panel, the object guide and the flat fallback are
ordinary DOM sharing one implementation. The guide (every object as a
real button with status text) is the keyboard/screen-reader route to
the same selection the 3D scene offers, and doubles as the core of the
no-WebGL fallback. Panels therefore work identically when 3D is
unavailable — accessibility is not a separate mode.

### 5. Reliability as a state machine, not an afterthought

`WorldExperience` runs a small mode machine: detecting → loading →
immersive ↔ fallback. WebGL support is probed once with a real context
creation before mounting; genuine `webglcontextlost` (listened for only
while the canvas is mounted, so view-switch disposal is never mistaken
for an outage) and any renderer error (React error boundary) hand over
to the functional flat view — same data, same actions, honest one-line
reason, restore affordance when the 3D layer can come back. Reduced
motion (system + in-app) stills every ambient animation and makes
camera transitions instantaneous.

### 6. Brand discipline extends into the scene

Scene materials consume design tokens measured live from
`globals.css` (sky, accent, ink, status families) plus documented
tints of the brand deep green for terrain — no new brand colours, no
gradients, no sparkle decoration, and NoToneMapping so the lemon-lime
accent stays true. Dark mode rests on the deep-green foundation as the
design system prescribes.

Alternatives considered for specific pieces: drei's `OrbitControls`
rejected for a fully constrained custom rig (clamped polar/distance,
focus choreography, reduced-motion, keyboard nudges) with zero extra
dependencies; 3D text labels rejected in favour of the HTML guide and
panels (crisper, accessible, cheaper).

## Consequences

- Now Playing's primary experience is the environment; the previous
  sections (Scene, Waiting Room, recently completed, gentle proof,
  quick actions) remain below it, so no Stage 07/08 capability
  regressed and nothing depends on WebGL.
- The world renders one primary active Season with capped open
  activities (20) and waiting entries (6); the overlay links to
  `/app/seasons` rather than pretending everything is present.
- `three`/R3F pin to React 19 (<19.4); a React major upgrade touching
  that range will need a coordinated bump (tracked by `next build`).
- three r188 specifics: PCFSoftShadowMap is gone (PCF used), and
  physical lighting divides Lambert irradiance by π — scene light
  intensities are documented on that π-scale.
- Developer verification harness `/world-preview` (fixtures, gated
  exactly like `/design-system`) exists for real-browser 3D checks;
  it ships no product data and is never linked publicly.
- Future environments (My Seasons, My Story, My Insights) extend the
  same contracts — new mapping modules and fetches behind the same
  `WorldExperience` — and are documented in
  [IMMERSIVE-EXPERIENCE.md](../IMMERSIVE-EXPERIENCE.md) §9.
