import { Card } from "@/components/ui/card";
import { CompletionActions, type CompletionDestination } from "@/features/onboarding/components/completion-actions";
import { startingPathFollowUp } from "@/features/onboarding/steps";
import type { StartingPath } from "@/lib/validation/onboarding";

const genericFollowUp =
  "Now Playing is your home base — nothing is expected of you. Have a look around.";

const nowPlaying: CompletionDestination = {
  destination: "/app/now",
  label: "Go to Now Playing",
};
const templateLibrary: CompletionDestination = {
  destination: "/app/templates",
  label: "Open the Template Library",
};
const firstSeason: CompletionDestination = {
  destination: "/app/seasons/new/own?first=1",
  label: "Build your first Season",
};

/** Where each starting path leads after completion (all allowlisted). */
const destinationsByPath: Record<StartingPath, { primary: CompletionDestination; secondary: CompletionDestination | null }> = {
  explore: { primary: nowPlaying, secondary: null },
  template: { primary: templateLibrary, secondary: nowPlaying },
  custom: { primary: firstSeason, secondary: nowPlaying },
};

/**
 * Step 8 — Completion. A polished send-off: no fake progress, no
 * invented achievements, just the honest "what happens next" for the
 * path the user chose, and real actions that record completion. The
 * custom path leads straight into the guided first-Season builder
 * (Stage 08).
 */
export function CompletionStep({
  startingPath,
}: {
  startingPath: string | null;
}) {
  const known = startingPath as StartingPath | null;
  const followUp = known && known in startingPathFollowUp
    ? startingPathFollowUp[known]
    : genericFollowUp;
  const destinations = known && known in destinationsByPath
    ? destinationsByPath[known]
    : { primary: nowPlaying, secondary: null };

  return (
    <div className="flex flex-col gap-6">
      <Card tone="quiet">
        <div className="p-5 sm:p-6">
          <p className="text-sm leading-relaxed text-ink-secondary">
            {followUp}
          </p>
        </div>
      </Card>

      <CompletionActions primary={destinations.primary} secondary={destinations.secondary} />
    </div>
  );
}
