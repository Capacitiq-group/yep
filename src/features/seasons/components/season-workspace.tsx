"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ListPlus, Milestone as MilestoneIcon, Plus, Puzzle } from "lucide-react";

import { buttonStyles } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/ui/empty-state";
import {
  ActivityCard,
} from "@/features/seasons/components/activity-card";
import { AddActivityDialog } from "@/features/seasons/components/add-activity-dialog";
import { AddMilestoneDialog, MilestoneCard } from "@/features/seasons/components/milestone-card";
import { PlotTwistDialog } from "@/features/seasons/components/plot-twist-dialog";
import type { Season, SeasonActivity, SeasonChange, SeasonMilestone } from "@/features/seasons/types";

/**
 * The Season workspace (Stage 07): milestones, activities, the Waiting
 * Room view, Plot Twist and all dialogs in one client island. Data
 * comes fully server-rendered and serialized; every mutation runs
 * through a server action and refreshes the page, so what you see is
 * always the real record.
 */

export interface SeasonWorkspaceProps {
  season: Season;
  milestones: SeasonMilestone[];
  activities: SeasonActivity[];
  waitingByActivity: Record<string, { reason: string; involved: string | null; expectedFollowUp: string | null }>;
  latestOutcomes: Record<
    string,
    { outcome: string; note: string | null; achieved: string | null; remaining: string | null }
  >;
  changes: SeasonChange[];
  today: string;
  archived: boolean;
}

export function SeasonWorkspace({
  season,
  milestones,
  activities,
  waitingByActivity,
  latestOutcomes,
  changes,
  today,
  archived,
}: SeasonWorkspaceProps) {
  const router = useRouter();
  const [addActivityOpen, setAddActivityOpen] = useState(false);
  const [addMilestoneOpen, setAddMilestoneOpen] = useState(false);
  const [plotTwistOpen, setPlotTwistOpen] = useState(false);
  const [presetMilestone, setPresetMilestone] = useState("");
  const [presetDue, setPresetDue] = useState<string | undefined>(undefined);

  const milestoneOptions = milestones.map((milestone) => ({ id: milestone.id, title: milestone.title }));

  const openAddActivity = (milestoneId = "", dueDate?: string) => {
    setPresetMilestone(milestoneId);
    setPresetDue(dueDate);
    setAddActivityOpen(true);
  };

  const childActivities = activities.filter(
    (activity) => activity.parentActivityId !== null
  );
  const parentActivities = activities.filter(
    (activity) => activity.parentActivityId === null
  );

  const milestoneGroups = milestones.map((milestone) => ({
    milestone,
    activities: parentActivities
      .filter((activity) => activity.milestoneId === milestone.id)
      .sort((a, b) => a.position - b.position),
  }));
  const generalActivities = parentActivities
    .filter((activity) => activity.milestoneId === null)
    .sort((a, b) => a.position - b.position);

  const waitingEntries = activities.filter((activity) => activity.status === "waiting");

  return (
    <div className="flex flex-col gap-8">
      {/* ── Action row ───────────────────────────────────────────────── */}
      {!archived ? (
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => openAddActivity()} className={buttonStyles("primary", "md")}>
            <Plus size={17} strokeWidth={2} aria-hidden="true" />
            Add activity
          </button>
          <button type="button" onClick={() => setAddMilestoneOpen(true)} className={buttonStyles("secondary", "md")}>
            <MilestoneIcon size={17} strokeWidth={2} aria-hidden="true" />
            Add milestone
          </button>
          <button type="button" onClick={() => setPlotTwistOpen(true)} className={buttonStyles("outline", "md")}>
            <Puzzle size={17} strokeWidth={2} aria-hidden="true" />
            Plot Twist
          </button>
        </div>
      ) : null}

      {/* ── Milestones & activities ──────────────────────────────────── */}
      <section aria-labelledby="plan-heading" className="flex flex-col gap-4">
        <h2 id="plan-heading" className="font-display text-h3 font-bold text-ink">
          The plan
        </h2>

        {milestones.length === 0 && activities.length === 0 ? (
          <Card tone="featured">
            <EmptyState
              icon={ListPlus}
              title="A blank plan, ready for its first step"
              body="Add a milestone for a meaningful stage, or skip straight to activities. Starting simple is starting well — you can add detail any time."
              action={
                <button type="button" onClick={() => openAddActivity()} className={buttonStyles("primary", "md")}>
                  <Plus size={17} strokeWidth={2} aria-hidden="true" />
                  Add the first activity
                </button>
              }
              secondaryAction={
                <button
                  type="button"
                  onClick={() => setAddMilestoneOpen(true)}
                  className="text-sm font-bold text-accent-strong hover:underline"
                >
                  Add a milestone instead
                </button>
              }
            />
          </Card>
        ) : null}

        {milestoneGroups.map(({ milestone, activities: groupActivities }) => (
          <div key={milestone.id} className="flex flex-col gap-3">
            <MilestoneCard
              milestone={milestone}
              showReorder={milestones.length > 1}
              isFirst={milestones[0]?.id === milestone.id}
              isLast={milestones[milestones.length - 1]?.id === milestone.id}
              onAddActivity={(milestoneId) => openAddActivity(milestoneId)}
            />
            {groupActivities.length > 0 ? (
              <div className="flex flex-col gap-2 pl-0 sm:pl-8">
                {groupActivities.map((activity) => (
                  <ActivityCard
                    key={activity.id}
                    activity={activity}
                    milestones={milestoneOptions}
                    today={today}
                    waiting={waitingByActivity[activity.id]}
                    latestOutcome={latestOutcomes[activity.id] ?? null}
                    detourChildren={childActivities.filter((c) => c.parentActivityId === activity.id)}
                    showReorder={groupActivities.length > 1}
                  />
                ))}
              </div>
            ) : null}
          </div>
        ))}

        {(generalActivities.length > 0 || (milestones.length === 0 && activities.length > 0)) ? (
          <div className="flex flex-col gap-3">
            <h3 className="font-display text-lg font-bold text-ink">
              {milestones.length > 0 ? "General activities" : "Activities"}
            </h3>
            <div className="flex flex-col gap-2">
              {generalActivities.map((activity) => (
                <ActivityCard
                  key={activity.id}
                  activity={activity}
                  milestones={milestoneOptions}
                  today={today}
                  waiting={waitingByActivity[activity.id]}
                  latestOutcome={latestOutcomes[activity.id] ?? null}
                  detourChildren={childActivities.filter((c) => c.parentActivityId === activity.id)}
                  showReorder={generalActivities.length > 1}
                />
              ))}
            </div>
          </div>
        ) : null}

        {activities.length > 0 && waitingEntries.length > 0 ? (
          <div className="rounded-lg border border-sky-border bg-sky-soft p-4">
            <p className="text-sm font-bold text-ink">
              Waiting Room — {waitingEntries.length} {waitingEntries.length === 1 ? "activity is" : "activities are"} parked on something
              outside your hands.
            </p>
            <p className="mt-1 text-xs text-ink-secondary">
              Waiting is a normal part of any real journey. These stay visible but never count
              against you, and they&apos;re excluded from anything overdue.
            </p>
          </div>
        ) : null}
      </section>

      {/* ── Change history ─────────────────────────────────────────── */}
      {changes.length > 0 ? (
        <section aria-labelledby="changes-heading" className="flex flex-col gap-3">
          <h2 id="changes-heading" className="font-display text-h3 font-bold text-ink">
            Changes along the way
          </h2>
          <div className="flex flex-col gap-2">
            {changes.map((change) => (
              <Card key={change.id} tone="quiet" className="p-4">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
                  {change.kind === "plot_twist" ? "Plot Twist" : "Plan adjustment"} ·{" "}
                  {new Date(change.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
                </p>
                <p className="mt-1 text-sm leading-relaxed text-ink-secondary">{change.summary}</p>
              </Card>
            ))}
          </div>
        </section>
      ) : null}

      {/* ── Dialogs ──────────────────────────────────────────────────── */}
      <AddActivityDialog
        seasons={[{ id: season.id, title: season.title }]}
        milestonesBySeason={{ [season.id]: milestoneOptions }}
        initialSeasonId={season.id}
        initialMilestoneId={presetMilestone}
        initialDueDate={presetDue}
        open={addActivityOpen}
        onClose={() => setAddActivityOpen(false)}
      />
      <AddMilestoneDialog seasonId={season.id} open={addMilestoneOpen} onClose={() => setAddMilestoneOpen(false)} />
      <PlotTwistDialog
        seasonId={season.id}
        activities={activities}
        open={plotTwistOpen}
        onClose={() => {
          setPlotTwistOpen(false);
          router.refresh();
        }}
      />
    </div>
  );
}
