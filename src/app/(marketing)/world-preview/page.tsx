import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container } from "@/components/ui/container";
import { WorldExperience } from "@/features/world/components/world-experience";
import type { WorldData } from "@/features/world/types";

/**
 * World verification harness (Stage 09) — DEVELOPER TOOLING, not part
 * of the public product.
 *
 * Renders the exact immersive experience component used by Now
 * Playing, against clearly-labelled synthetic fixtures, so the 3D
 * scene, camera, panels, guide and fallback can be exercised in a real
 * browser at any width without a signed-in account. It follows the
 * /design-system precedent: never linked from a public surface, 404 in
 * production unless YEP_ENABLE_DESIGN_SYSTEM=true, source kept so the
 * harness itself is never lost.
 *
 * The fixtures here NEVER touch the product: the app's data path is
 * `getWorldData()` → `WorldExperience` on /app/now, verified by unit
 * tests. This page is only a rendering workbench.
 */

function worldPreviewEnabled(): boolean {
  return (
    process.env.NODE_ENV === "development" ||
    process.env.YEP_ENABLE_DESIGN_SYSTEM === "true"
  );
}

export const metadata: Metadata = {
  title: "World preview",
  description: "Developer harness for the immersive world (synthetic fixtures).",
  robots: { index: false, follow: false },
};

const FIXTURES: WorldData = {
  today: "2026-03-10",
  season: {
    id: "fixture-season",
    title: "Harness Season — synthetic data",
    outcome: "Prove the world renders",
    category: "personal_development",
    customCategory: null,
    status: "active",
    startDate: "2026-03-01",
    targetDate: "2026-05-30",
  },
  extraActiveSeasonCount: 1,
  milestones: [
    {
      id: "fixture-m-1",
      seasonId: "fixture-season",
      title: "Reached destination (fixture)",
      description: "A completed milestone — shown as reached.",
      targetDate: null,
      position: 0,
      status: "completed",
      completedAt: "2026-03-05T00:00:00Z",
    },
    {
      id: "fixture-m-2",
      seasonId: "fixture-season",
      title: "Next destination (fixture)",
      description: "The first open milestone — the lime beacon.",
      targetDate: "2026-04-15",
      position: 1,
      status: "active",
      completedAt: null,
    },
    {
      id: "fixture-m-3",
      seasonId: "fixture-season",
      title: "Later destination (fixture)",
      description: null,
      targetDate: null,
      position: 2,
      status: "active",
      completedAt: null,
    },
  ],
  activities: [
    {
      id: "fixture-a-1",
      seasonId: "fixture-season",
      milestoneId: "fixture-m-2",
      title: "Due today (fixture)",
      description: "Selecting me opens the contextual panel with real actions.",
      dueDate: "2026-03-10",
      priority: "high",
      status: "todo",
      waitingReason: null,
      waitingInvolved: null,
      waitingFollowUp: null,
    },
    {
      id: "fixture-a-2",
      seasonId: "fixture-season",
      milestoneId: "fixture-m-2",
      title: "Due next week (fixture)",
      description: null,
      dueDate: "2026-03-17",
      priority: "normal",
      status: "todo",
      waitingReason: null,
      waitingInvolved: null,
      waitingFollowUp: null,
    },
    {
      id: "fixture-a-3",
      seasonId: "fixture-season",
      milestoneId: null,
      title: "No date yet (fixture)",
      description: null,
      dueDate: null,
      priority: "low",
      status: "todo",
      waitingReason: null,
      waitingInvolved: null,
      waitingFollowUp: null,
    },
    {
      id: "fixture-a-4",
      seasonId: "fixture-season",
      milestoneId: "fixture-m-1",
      title: "Overdue but calm (fixture)",
      description: "Dates guide; they never judge.",
      dueDate: "2026-03-06",
      priority: "normal",
      status: "todo",
      waitingReason: null,
      waitingInvolved: null,
      waitingFollowUp: null,
    },
    {
      id: "fixture-a-5",
      seasonId: "fixture-season",
      milestoneId: null,
      title: "Waiting on a reply (fixture)",
      description: "Resting at the Waiting Shore.",
      dueDate: null,
      priority: "normal",
      status: "waiting",
      waitingReason: "Waiting on the studio's availability",
      waitingInvolved: "Studio manager",
      waitingFollowUp: "2026-03-20",
    },
  ],
  completedMilestoneCount: 1,
};

export default function WorldPreviewPage() {
  if (!worldPreviewEnabled()) notFound();

  return (
    <Container className="py-10">
      <div className="mx-auto flex max-w-5xl flex-col gap-4">
        <header className="flex flex-col gap-1">
          <p className="eyebrow">Developer harness · synthetic fixtures</p>
          <h1 className="font-display text-h2 font-extrabold text-ink">World preview</h1>
          <p className="text-sm leading-relaxed text-ink-secondary">
            The exact immersive experience component Now Playing uses, rendered
            here against clearly-labelled synthetic fixtures so rendering,
            camera, panels, guide and fallback can be verified in a real
            browser. Nothing on this page is product data; the app&apos;s own
            data path is exercised by unit tests.
          </p>
        </header>
        <WorldExperience data={FIXTURES} />
        <p className="text-xs text-ink-muted">
          Checks to perform: terrain and lighting render · beacons show
          reached/next/ahead states · today&#39;s stone is lime · overdue is
          calm warning · waiting rests at the shore · drag orbits · scroll
          zooms · tap opens the panel · Escape closes · guide lists everything
          · keyboard arrows orbit after focusing the world · reduced-motion
          preference stills every animation.
        </p>
      </div>
    </Container>
  );
}
