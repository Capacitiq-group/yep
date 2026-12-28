import { Card } from "@/components/ui/card";
import { CompletionActions } from "@/features/onboarding/components/completion-actions";
import { startingPathFollowUp } from "@/features/onboarding/steps";
import type { StartingPath } from "@/lib/validation/onboarding";

const genericFollowUp =
  "Now Playing is your home base — nothing is expected of you. Have a look around.";

/**
 * Step 7 — Completion. A polished send-off: no fake progress, no
 * invented achievements, just the honest "what happens next" for the
 * path the user chose, and real actions that record completion.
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

  return (
    <div className="flex flex-col gap-6">
      <Card tone="quiet">
        <div className="p-5 sm:p-6">
          <p className="text-sm leading-relaxed text-ink-secondary">
            {followUp}
          </p>
        </div>
      </Card>

      <CompletionActions showTemplateShortcut={known === "template"} />
    </div>
  );
}
