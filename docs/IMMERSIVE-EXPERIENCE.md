# The Immersive Experience

**Status:** Active (Stage 09). This document explains how Yep's 3D world
works, why it was built this way, and how the next immersive environments
plug into the same architecture.

Now Playing (`/app/now`) is no longer a dashboard with a decoration on
top — it opens into **a place**: a stylised 3D landscape where the
active Season is a path, milestones are destinations along it, open
activities are objects beside it, and what's out of your hands rests at
the Waiting Shore. Everything in the world comes from real records.
Nothing in the world can show progress the records don't contain.

- **Developer harness (fixtures):** `/world-preview` — 404 unless
  enabled like `/design-system` (`next dev` or
  `YEP_ENABLE_DESIGN_SYSTEM=true`). Never linked publicly.
- **Architecture decision:** [ADR-0010](decisions/0010-immersive-3d-world.md)
- **Scene code:** `src/features/world/`
- **Data service:** `src/server/seasons/world.ts`

---

## 1. Technology choice (and what was rejected)

| Candidate | Verdict |
| --- | --- |
| **React Three Fiber 9 + three.js r188 (WebGL)** | **Chosen.** Declarative React components fit the codebase's architecture; the full three.js renderer delivers real depth, lighting, shadows, fog and camera work; works in the Next 16 App Router as a client-only dynamic import; tree-shakes cleanly; Vercel-friendly (static assets). |
| Raw three.js | Rejected: imperative scene graphs fight React's model, manual disposal and loop plumbing raise maintenance cost. |
| Babylon.js | Rejected: a full game engine (editor, loaders, physics) for one stylised environment — heavier bundle, weaker React fit. |
| PlayCanvas / Unity WebGL | Rejected: external editor tooling, poor CI/Vercel fit, no. |
| WebGPU-first | Rejected for now: Safari/mobile WebGPU support is still incomplete; WebGL2/WebGL is the reliable baseline (WebGL1 fallback accepted by the renderer). |

Installed dependencies: `three`, `@react-three/fiber`, `@types/three`
(dev). **No competing 3D framework was added.** The world bundle is
loaded only on pages that render the world (`next/dynamic`, `ssr:false`)
— three.js never enters another route's bundle.

## 2. Architecture (reusable, not one giant component)

```
src/features/world/
  types.ts                      — WorldData / WorldLayout shapes (serialisable)
  mapping.ts                    — PURE data → world derivation
  hooks/
    use-world-palette.ts        — design tokens → scene palette (useSyncExternalStore)
    use-webgl.ts                — honest WebGL feature detection
  components/
    world-experience.tsx        — orchestrator (mode state machine, selection, keyboard)
    world-canvas.tsx            — the only place a WebGL canvas is created
    world-scene.tsx             — scene composition (atmosphere + environment + data layer)
    terrain.tsx                 — displaced plane from the shared height function
    season-path.tsx             — the Season path ribbon
    environment-props.tsx       — trees, rocks, water, clouds, homestead (instanced)
    milestone-beacon.tsx        — milestone destination landmark
    activity-marker.tsx         — open-activity waymarker
    you-are-here.tsx            — honest current-position marker
    camera-rig.tsx              — constrained orbit + focus transitions
    world-overlay.tsx           — Season chip, camera/view controls, hint
    selection-panel.tsx         — contextual info + REAL actions (outcomes, Detour, Waiting)
    world-guide.tsx             — accessible object list (also the fallback's core)
    world-fallback.tsx          — functional flat view when 3D can't run
src/server/seasons/world.ts     — RLS-scoped data fetch for the world
```

Separation of concerns (§ of the stage brief): render provider
(`world-canvas`), world configuration (`mapping.ts` constants), assets
(`environment-props`), camera (`camera-rig`), lighting (palette →
`world-scene` lights), interactive objects (`*-marker`, `*-beacon`),
world state (experience orchestrator), data mapping (`mapping.ts` +
`world.ts`), contextual UI (`selection-panel`, `world-overlay`,
`world-guide`), loading/error (`WorldLoading`, error boundary,
fallback), performance (see §6).

### The mapping layer — data becomes place, deterministically

`buildWorldLayout(data: WorldData): WorldLayout` is pure: the same
records always build the same world. Positions are derived from record
ids and ordering (FNV-1a seeds + a shared analytic path curve), never
from render time. The same height function (`terrainHeight`) shapes the
terrain mesh, the path ribbon and every object placement, so the world
never disagrees with itself.

Honesty rules encoded in the mapping (asserted by
`tests/features/world-mapping.test.ts`):

- Milestone visuals come **only** from real status: `completed` →
  reached; the first not-completed by position → next; the rest →
  ahead. Nothing ever "arrives" by itself.
- "You are here" is the earliest-due open step (then priority — the
  same ordering the rest of Yep uses), or the next milestone when
  nothing is due, or the path's end **only** when every milestone is
  completed, or the homestead when the journey hasn't begun.
- Waiting activities rest at the shore — visible, calm, out of your
  hands, never counted against you.
- With no active Season there is no path, no beacons, no fabricated
  journey — just the quiet landscape and an honest invitation.

## 3. Data flow and security

`/app/now` (server component) → `getWorldData(userId, timezone)`
(`src/server/seasons/world.ts`) → serialisable `WorldData` props →
`WorldExperience` (client).

- Identity comes from the verified session (like every service);
  every query is additionally scoped `.eq("user_id", userId)` on top
  of RLS. The world cannot bypass the app's service/security
  architecture — it has **no** client-side data path at all.
- The world renders **one** primary Season (most recently updated
  active one) with all of its milestones and a capped slice of open
  activities (`WORLD_ACTIVITY_CAP = 20`, `WORLD_WAITING_CAP = 6`) so
  the place stays readable and cheap. The overlay links to
  `/app/seasons` for the complete picture instead of pretending
  everything is on the ground.
- Actions in the panels call the **same server actions** as the Season
  workspace: `recordOutcomeAction`, `markWaitingAction`,
  `resolveWaitingAction`, `detourActivityAction`,
  `setMilestoneStatusAction`. There is no 3D-only activity store — the
  world is a view of the one source of truth.
- After an action succeeds, `router.refresh()` re-renders the server
  data; when the acted-on object leaves the world (e.g. a "done"
  outcome), the panel closes gracefully and the world itself is the
  confirmation.

## 4. Camera & spatial navigation (§6)

`CameraRig` is a deliberately constrained orbit — no free pan, no roll,
no way to get lost:

- **Rotate:** one-finger / mouse drag. **Zoom:** wheel or pinch,
  clamped (radius 9–58, polar 0.34–1.4 rad). The guided overview looks
  from a fixed calm vantage up the path.
- **Focus:** selecting an object glides the camera to frame it; closing
  the panel keeps the view; **Overview** (button, or `0`/`Home` key)
  returns home. Transitions are damped exponential eases (~7.5/s), and
  **reduced-motion jumps instantly**.
- **Keyboard:** the world wrapper is focusable with a descriptive
  `aria-label`; Arrow keys orbit, `+`/`-` zoom, `0`/`Home` resets.
- **No dead ends:** the hint chip teaches the gestures; the overlay's
  controls are always visible; taps vs drags are separated by R3F's
  pointer-delta so rotating past an object never selects it.

## 5. Interface layer (§7) — panels, not modals

Selecting anything opens the **contextual panel** (side card on
desktop, bottom sheet on small screens) — non-modal, world visible,
Escape closes, focus moves in on open. Contents are real:

- **Activity:** status badge (Today / Past its date / Coming up / No
  date yet / Waiting), due date, priority, the milestone it serves,
  description, waiting details — plus actions: **Record outcome** (the
  four honest outcomes with note, achieved/remaining for partial, and
  the optional kinder date), **Smaller step** (Detour), **Waiting on
  something?** (Waiting Room). A waiting activity offers "Dependency
  resolved — back to open".
- **Milestone:** status, target date, position, linked open steps, and
  "Mark as reached" (confirm dialog first) for the next destination.
- The **object guide** lists every object as a real HTML button with
  status text and dates — the keyboard/screen-reader route to the same
  selection, and the structural core of the flat fallback.

The panel layer never depends on WebGL: the guide and the fallback
host the identical component (§10/§11).

## 6. Performance & reliability (§10)

- **Budgets:** procedural geometry only (no model downloads);
  instanced trees/rocks (three draw calls for ~70 objects); one
  directional shadow light with a 1024² map; DPR capped at
  `[1, 1.75]`; fog culls the horizon; three's frustum culling on.
  The 3D chunk (~950 KB raw, lazy-loaded) never touches other routes.
- **Lifecycle:** `next/dynamic({ ssr: false })` mounts the canvas
  client-only; R3F disposes geometries/materials on unmount; the
  `ContextLossGuard` listens for genuine `webglcontextlost` **only
  while mounted** (removing the listener on unmount, so the context
  destruction of switching views is never mistaken for an outage) and
  hands over to the fallback; a React error boundary converts any
  renderer failure into the same handoff.
- **Fallback:** the flat view is a reliability measure, not a
  replacement — same data, same panels, same actions, with an honest
  one-line reason and a "Return to the 3D world" affordance when the
  3D layer can plausibly come back. WebGL support is probed once via a
  real context creation (`use-webgl.ts`) *before* mounting, so
  unsupported environments never flash a broken canvas.
- **Reduced motion:** the system media query and the in-app preference
  (via `ThemeProvider`) both still every animation — cloud drift, the
  pulse rings, the floating marker — and make camera transitions
  instantaneous. The world remains fully usable as a still place.
- **Responsive:** the hero is `70svh` (min 416px) and verified at
  375 / 768 / 1024 / 1440 px: no horizontal overflow, the Season chip
  wraps, controls stay ≥40 px, panels become bottom sheets, and camera
  gestures live only inside the world's own surface.

## 7. Loading & transitions (§12)

The server resolves world data before render; the dynamic canvas shows
a brief branded loader ("Preparing your world…"). There is **no
forced intro animation** — the camera opens on the final overview and
objects are simply there. Motion is reserved for meaning: a focus
transition when you select, the next destination's breathing ring, the
floating "you are here" marker, slow clouds. Every animated detail
collapses under reduced motion.

## 8. Accessibility (§11)

- The object guide gives every world object a semantic, keyboard-
  reachable presentation with non-colour status text.
- The context panel is real HTML (native focus, Escape, visible focus
  rings, labelled controls) — identical with and without 3D.
- The canvas is a decorative rendering of data that is fully available
  elsewhere on the same screen (guide + supporting sections); the
  wrapper carries a `role="group"` with `aria-roledescription` and an
  instructional label, and the `<figcaption>` summarises the world.
- Status is never colour alone: beacons and stones differ in shape and
  the guide/panel carry explicit text.

## 9. Future environments (§9)

The architecture is deliberately generic: `WorldExperience` renders any
`WorldData`; the scene composition and object components are reusable;
`mapping.ts` is where an environment's identity lives. The planned
environments build on the same contracts **when their stages arrive**:

| Environment | Uses |
| --- | --- |
| My Seasons | One `WorldData` per Season; the mapping gains per-Season ambience (palette/lighting variations). |
| My Story | Timeline events → waypoints along a longer road; `world.ts` gains a story fetch. |
| My Insights | Personal patterns → environmental weather/terrain expressions; new mapping module, same renderer. |

No placeholder screens for these exist, and none were faked: the
contracts above are what ships today.

## 10. Verification record (Stage 09)

- **Unit/integration:** 22 new tests (mapping honesty + determinism,
  world service scoping/caps); full suite 388 tests green;
  `typecheck`, `eslint`, `next build`, `check:contrast` all pass.
- **Real-browser 3D verification** (gated `/world-preview` harness,
  Playwright-driven Chromium): light + dark themes at 1440/768/375 px —
  terrain/path/beacons/stones/shore render; drag-orbit, wheel zoom and
  keyboard orbit work; pointer selection opens the panel with the
  camera focusing; the outcome form renders inline; the guide lists
  and selects; the flat fallback and its restore button round-trip;
  no horizontal overflow at any tested width; console clean apart from
  the expected unconfigured-Supabase notice and three.js deprecation
  warnings.
- **Fixed during verification:** path ribbon winding (was back-face
  culled), physical-lighting intensity scale (three r155+ Lambert /π),
  context-loss false positive on view switch.
- **Known limits:** shadow softness is PCF (r188 removed PCFSoft);
  `THREE.Clock` deprecation warning comes from R3F internals; the
  authenticated `/app/now` data path is exercised by unit tests (no
  local Supabase credentials) while the rendering layer is verified
  visually through the harness.
