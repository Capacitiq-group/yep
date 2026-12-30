/**
 * Data → world mapping (Stage 09).
 *
 * Pure, deterministic functions that turn real Season records into a
 * coherent place. Deterministic means the same records always produce
 * the same world: positions are derived from ids and ordering, never
 * from render time or randomness, so the environment is stable across
 * visits and cheap to test.
 *
 * Geometry conventions (shared with the render components):
 *  - Y-up, ground plane at y = 0, world units ~ metres.
 *  - The journey runs from the homestead in the south (z ≈ +20)
 *    toward the far end of the path in the north (z ≈ −52).
 *  - The season path is an analytic curve (pathX at a given z), so the
 *    terrain, the path ribbon and object placement all agree exactly.
 *
 * Honesty rules encoded here:
 *  - Milestones sit at fixed slots in position order; their visual
 *    state comes only from real status (completed / next / ahead).
 *  - "You are here" is the next open step (earliest due, then
 *    priority), or the next active milestone, or an honest rest point.
 *    It can never run ahead of what the records say.
 *  - Waiting activities rest at the Waiting Shore — out of your hands,
 *    on the record, never counted against you.
 */

import type {
  ActivityVisualState,
  MilestoneVisualState,
  PlacedActivity,
  PlacedMilestone,
  WorldData,
  WorldLayout,
  WorldMilestone,
  YouAreHere,
} from "./types";

/* ── Constants (shared with the environment renderer) ───────────────── */

export const WORLD_BOUNDS = {
  /** Journey start (homestead edge). */
  pathStartZ: 20,
  /** Journey end — the path continues a little past the last slot. */
  pathEndZ: -52,
  pathStart: [2, 0, 26] as [number, number, number],
  homestead: [2, 0, 29] as [number, number, number],
  waitingShore: [-19, 0, 14] as [number, number, number],
};

export const TERRAIN_SIZE = 150;
/** Lake geometry shared by the mapping and the environment renderer. */
export const LAKE_CONSTANTS = { radius: 8.5 } as const;
const LAKE_RADIUS = LAKE_CONSTANTS.radius;

/* ── Deterministic helpers ──────────────────────────────────────────── */

/** FNV-1a string hash → [0, 1). Stable seeds from stable ids. */
export function seedFromId(id: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i += 1) {
    hash ^= id.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0) / 4294967296;
}

function hash2(ix: number, iy: number): number {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

/** Deterministic 2D value noise in [0, 1]. */
export function valueNoise(x: number, y: number): number {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = smooth(x - ix);
  const fy = smooth(y - iy);
  const a = hash2(ix, iy);
  const b = hash2(ix + 1, iy);
  const c = hash2(ix, iy + 1);
  const d = hash2(ix + 1, iy + 1);
  return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/* ── Path & terrain shape ───────────────────────────────────────────── */

/** The season path's lateral offset at a given z (analytic, stable). */
export function pathX(z: number): number {
  return Math.sin(z * 0.055) * 5.2 + Math.sin(z * 0.021 + 1.7) * 3.4;
}

/** Closest distance from (x, z) to the path curve (approximate, stable). */
export function distanceToPath(x: number, z: number): number {
  const cz = clamp(z, WORLD_BOUNDS.pathEndZ, WORLD_BOUNDS.pathStartZ);
  return Math.abs(x - pathX(cz));
}

/**
 * Terrain height at (x, z). Rolling hills rising gently toward the
 * rim (a calm bowl), flattened along the path corridor and dipped
 * under the lake. Shared by the terrain mesh, the path ribbon and
 * every object so the world never disagrees with itself.
 */
export function terrainHeight(x: number, z: number): number {
  const rolling =
    (valueNoise(x * 0.045 + 11.3, z * 0.045 + 7.7) - 0.5) * 5.2 +
    (valueNoise(x * 0.11 + 3.1, z * 0.11 + 9.4) - 0.5) * 1.7;
  const rim = smoothstep(38, 72, Math.hypot(x, z)) * 7.5;
  const corridor = 1 - smoothstep(3, 10, distanceToPath(x, z));
  const lakeDistance = Math.hypot(
    x - WORLD_BOUNDS.waitingShore[0],
    z - WORLD_BOUNDS.waitingShore[2]
  );
  const lakeDip = (1 - smoothstep(LAKE_RADIUS * 0.55, LAKE_RADIUS * 1.35, lakeDistance)) * 2.6;
  const shaped = rolling * (0.22 + 0.78 * (1 - corridor)) * (1 - smoothstep(LAKE_RADIUS * 0.4, LAKE_RADIUS * 1.4, lakeDistance));
  return shaped + rim - lakeDip;
}

/** Water surface height of the Waiting Shore lake. */
export const WATER_LEVEL = -0.55;

/**
 * Position along the path for milestone slot t ∈ [0, 1]
 * (0 = start of the path, 1 = far end). Slots leave room at both ends.
 */
export function pathSlot(t: number): [number, number, number] {
  const clamped = clamp(t, 0, 1);
  const z = lerp(WORLD_BOUNDS.pathStartZ, WORLD_BOUNDS.pathEndZ, clamped);
  const x = pathX(z);
  return [x, 0, z];
}

/* ── Visual state derivation (real records only) ───────────────────── */

export function activityVisual(
  activity: { status: "todo" | "waiting"; dueDate: string | null },
  today: string
): ActivityVisualState {
  if (activity.status === "waiting") return "waiting";
  if (activity.dueDate === null) return "someday";
  if (activity.dueDate < today) return "overdue";
  if (activity.dueDate === today) return "today";
  return "upcoming";
}

/**
 * Milestone visuals from position order + real status. Exactly one
 * "next" milestone exists when at least one milestone is not complete;
 * paused/waiting Seasons never display as completed (the world only
 * renders for active Seasons — see the server service).
 */
export function milestoneVisuals(milestones: WorldMilestone[]): MilestoneVisualState[] {
  let nextAssigned = false;
  return milestones.map((milestone) => {
    if (milestone.status === "completed") return "reached" as const;
    if (!nextAssigned) {
      nextAssigned = true;
      return "next" as const;
    }
    return "ahead" as const;
  });
}

/* ── The full layout ────────────────────────────────────────────────── */

function priorityRank(priority: string): number {
  return priority === "high" ? 0 : priority === "normal" ? 1 : 2;
}

/**
 * Build the complete world layout from real records. Pure and
 * deterministic: identical input → identical world.
 */
export function buildWorldLayout(data: WorldData): WorldLayout {
  const visuals = milestoneVisuals(data.milestones);

  const placedMilestones: PlacedMilestone[] = data.milestones.map((milestone, index) => {
    const slot = pathSlot((index + 1) / (data.milestones.length + 1));
    const seed = seedFromId(milestone.id);
    // A small deterministic clearing offset keeps beacons off the
    // exact path line while preserving their order along it.
    const side = seed > 0.5 ? 1 : -1;
    const offset = 2.6 + seed * 1.8;
    const px = slot[0] + side * offset * 0.9;
    const pz = slot[2] + (seed - 0.5) * 1.6;
    return {
      ...milestone,
      visual: visuals[index],
      worldPosition: [px, terrainHeight(px, pz), pz],
    };
  });

  const milestoneById = new Map(placedMilestones.map((m) => [m.id, m]));

  // Activities: cluster around their milestone (or the homestead when
  // free-standing), with deterministic per-id scatter.
  const scatterRadius = { overdue: 4.2, today: 3.4, upcoming: 4.6, someday: 4.6, waiting: 5.4 } as const;
  const placedActivities: PlacedActivity[] = data.activities.map((activity) => {
    const seed = seedFromId(activity.id);
    const angle = seed * Math.PI * 2;
    const radius = 1.8 + seedFromId(`${activity.id}:r`) * scatterRadius[
      activity.status === "waiting" ? "waiting" : activityVisual(activity, data.today)
    ];
    const anchor = activity.milestoneId
      ? milestoneById.get(activity.milestoneId)?.worldPosition ?? WORLD_BOUNDS.homestead
      : WORLD_BOUNDS.homestead;
    const px = anchor[0] + Math.cos(angle) * radius;
    const pz = anchor[2] + Math.sin(angle) * radius * 0.8;
    return {
      ...activity,
      visual: activityVisual(activity, data.today),
      worldPosition: [px, terrainHeight(px, pz), pz],
    };
  });

  // Waiting activities rest at the shore, arranged along the bank.
  const waiting = placedActivities.filter((a) => a.status === "waiting");
  waiting.forEach((activity, index) => {
    const bankAngle = 0.55 + index * 0.5;
    const px = WORLD_BOUNDS.waitingShore[0] + Math.cos(bankAngle) * (LAKE_RADIUS + 1.9);
    const pz = WORLD_BOUNDS.waitingShore[2] + Math.sin(bankAngle) * (LAKE_RADIUS + 1.9) * 0.85;
    activity.worldPosition = [px, terrainHeight(px, pz), pz];
  });

  // ── You are here — honest position only ────────────────────────────
  const openTodo = placedActivities
    .filter((a) => a.status === "todo")
    .sort((a, b) => {
      const aDue = a.dueDate ?? "9999-12-31";
      const bDue = b.dueDate ?? "9999-12-31";
      if (aDue !== bDue) return aDue < bDue ? -1 : 1;
      return priorityRank(a.priority) - priorityRank(b.priority);
    });

  let youAreHere: YouAreHere;
  if (openTodo.length > 0) {
    youAreHere = {
      kind: "activity",
      worldPosition: openTodo[0].worldPosition,
      label: openTodo[0].title,
      targetId: openTodo[0].id,
      targetType: "activity",
    };
  } else {
    const nextMilestone = placedMilestones.find((m) => m.visual === "next");
    if (nextMilestone) {
      youAreHere = {
        kind: "milestone",
        worldPosition: nextMilestone.worldPosition,
        label: nextMilestone.title,
        targetId: nextMilestone.id,
        targetType: "milestone",
      };
    } else if (data.season && placedMilestones.length > 0) {
      // Every milestone reached — the path end is honestly yours.
      const end = pathSlot(1);
      youAreHere = {
        kind: "summit",
        worldPosition: [end[0], terrainHeight(end[0], end[2]), end[2]],
        label: "Every destination reached",
        targetId: null,
        targetType: null,
      };
    } else {
      youAreHere = {
        kind: "home",
        worldPosition: WORLD_BOUNDS.homestead,
        label: data.season
          ? "Ready for your next step"
          : "Your space, waiting for a Season",
        targetId: null,
        targetType: null,
      };
    }
  }

  // Path polyline samples for the ribbon renderer.
  const pathPoints: Array<[number, number, number]> = [];
  const samples = 42;
  for (let i = 0; i <= samples; i += 1) {
    const t = i / samples;
    const [x, , z] = pathSlot(t);
    pathPoints.push([x, terrainHeight(x, z), z]);
  }

  return {
    hasSeason: data.season !== null,
    milestones: placedMilestones,
    activities: placedActivities,
    youAreHere,
    pathPoints,
    homestead: WORLD_BOUNDS.homestead,
    waitingShore: WORLD_BOUNDS.waitingShore,
  };
}
