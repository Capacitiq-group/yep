"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  Archive,
  CheckCircle2,
  Clock3,
  PauseCircle,
  PlayCircle,
  RotateCcw,
  CircleSlash,
} from "lucide-react";

import { buttonStyles } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/dialog";
import { seasonStatusMeta } from "@/features/seasons/lifecycle";
import type { SeasonStatus } from "@/features/seasons/types";
import { setSeasonStatusAction } from "@/server/seasons/actions";

/**
 * Lifecycle controls for one Season (Stage 07 §15).
 *
 * Every button maps to an allowed transition; hard-to-reverse moves
 * (complete, set down, archive) confirm first. Nothing here can put a
 * Season into a contradictory state — the transition map is enforced
 * server-side too. A paused Season visibly "steps out of the way" of
 * active priorities; a waiting Season is clearly distinguished.
 */

export interface SeasonLifecycleControlsProps {
  seasonId: string;
  status: SeasonStatus;
}

interface PendingTransition {
  status: SeasonStatus;
  title: string;
  body: string;
  confirmLabel: string;
  destructive: boolean;
}

/** The actions offered for each status, in display order. */
const ACTIONS: Record<SeasonStatus, Array<{
  label: string;
  icon: typeof CheckCircle2;
  to: SeasonStatus;
  confirm?: { title: string; body: string; confirmLabel: string; destructive?: boolean };
  variant?: "primary" | "secondary" | "tertiary" | "outline";
}>> = {
  draft: [
    {
      label: "Start this Season",
      icon: PlayCircle,
      to: "active",
      variant: "primary",
    },
    {
      label: "Set it down",
      icon: CircleSlash,
      to: "abandoned",
      confirm: {
        title: "Set this Season down?",
        body: "You can revisit it any time — its record stays honest and intact, and starting again never erases what happened.",
        confirmLabel: "Set it down",
      },
    },
    {
      label: "Archive",
      icon: Archive,
      to: "archived",
      confirm: {
        title: "Archive this draft?",
        body: "Archived Seasons are filed away safely with everything in them. Nothing is deleted.",
        confirmLabel: "Archive",
        destructive: false,
      },
    },
  ],
  active: [
    {
      label: "Mark complete",
      icon: CheckCircle2,
      to: "completed",
      confirm: {
        title: "Mark this Season complete?",
        body: "Your milestones and activity history are kept in full, and the completion becomes part of your story. You can revisit a completed Season later without losing the record.",
        confirmLabel: "Mark complete",
        destructive: false,
      },
    },
    { label: "Pause", icon: PauseCircle, to: "paused" },
    { label: "Waiting on something", icon: Clock3, to: "waiting" },
    {
      label: "Set it down",
      icon: CircleSlash,
      to: "abandoned",
      confirm: {
        title: "Set this Season down?",
        body: "This isn't a failure — it's a direction you stepped away from. All records remain, and you can pick it back up whenever life allows.",
        confirmLabel: "Set it down",
      },
    },
  ],
  paused: [
    { label: "Resume", icon: PlayCircle, to: "active", variant: "primary" },
    {
      label: "Set it down",
      icon: CircleSlash,
      to: "abandoned",
      confirm: {
        title: "Set this Season down?",
        body: "The record stays. You can revisit it later or archive it.",
        confirmLabel: "Set it down",
      },
    },
  ],
  waiting: [
    { label: "Back in motion", icon: PlayCircle, to: "active", variant: "primary" },
    {
      label: "Set it down",
      icon: CircleSlash,
      to: "abandoned",
      confirm: {
        title: "Set this Season down?",
        body: "The record stays. You can revisit it later or archive it.",
        confirmLabel: "Set it down",
      },
    },
  ],
  completed: [
    { label: "Revisit this Season", icon: RotateCcw, to: "active" },
    {
      label: "Archive",
      icon: Archive,
      to: "archived",
      confirm: {
        title: "Archive this Season?",
        body: "It will be filed away with its complete history — milestones, activities and story all kept.",
        confirmLabel: "Archive",
        destructive: false,
      },
    },
  ],
  abandoned: [
    { label: "Pick it back up", icon: PlayCircle, to: "active", variant: "primary" },
    {
      label: "Archive",
      icon: Archive,
      to: "archived",
      confirm: {
        title: "Archive this Season?",
        body: "It will be filed away with its complete history. Nothing is deleted.",
        confirmLabel: "Archive",
        destructive: false,
      },
    },
  ],
  archived: [],
};

export function SeasonLifecycleControls({ seasonId, status }: SeasonLifecycleControlsProps) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState<PendingTransition | null>(null);

  const runTransition = (to: SeasonStatus) => {
    setError(null);
    startTransition(async () => {
      const result = await setSeasonStatusAction(seasonId, to);
      if (!result.ok) {
        setError(result.error ?? "That change didn't work. Try again.");
      } else {
        router.refresh();
      }
    });
  };

  const actions = ACTIONS[status];

  return (
    <div className="flex flex-col items-start gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {actions.map((action) => (
          <button
            key={action.to + action.label}
            type="button"
            disabled={pending}
            onClick={() => {
              if (action.confirm) {
                setConfirming({
                  status: action.to,
                  title: action.confirm.title,
                  body: action.confirm.body,
                  confirmLabel: action.confirm.confirmLabel,
                  destructive: action.confirm.destructive ?? true,
                });
              } else {
                runTransition(action.to);
              }
            }}
            className={buttonStyles(action.variant ?? "secondary", "sm")}
          >
            <action.icon size={16} strokeWidth={2} aria-hidden="true" />
            {action.label}
          </button>
        ))}
      </div>
      {status !== "archived" ? (
        <p className="text-xs text-ink-secondary">
          {seasonStatusMeta[status].description}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="text-sm font-bold text-danger">
          {error}
        </p>
      ) : null}

      <ConfirmDialog
        open={confirming !== null}
        onCancel={() => setConfirming(null)}
        onConfirm={() => {
          const target = confirming;
          setConfirming(null);
          if (target) runTransition(target.status);
        }}
        title={confirming?.title ?? ""}
        body={confirming?.body ?? ""}
        confirmLabel={confirming?.confirmLabel ?? "Confirm"}
        destructive={confirming?.destructive ?? true}
        loading={pending}
      />
    </div>
  );
}
