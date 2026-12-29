"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Trash2 } from "lucide-react";

import { ConfirmDialog } from "@/components/ui/dialog";
import { deleteSeasonAction } from "@/server/seasons/actions";

/**
 * Season deletion (§27) — explicit, explained and confirmed. The
 * consequences are spelled out honestly: milestones, activities,
 * recorded outcomes, waiting notes and change history go with the
 * Season; Timeline of Proof events survive so the story never loses
 * what actually happened.
 */
export interface DeleteSeasonControlProps {
  seasonId: string;
  seasonTitle: string;
  counts: { milestones: number; activities: number };
}

export function DeleteSeasonControl({ seasonId, seasonTitle, counts }: DeleteSeasonControlProps) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const confirmDelete = () => {
    setError(null);
    startTransition(async () => {
      const result = await deleteSeasonAction(seasonId);
      if (!result.ok) {
        setError(result.error ?? "The Season couldn't be deleted. Try again.");
        return;
      }
      setOpen(false);
      router.push("/app/seasons");
      router.refresh();
    });
  };

  return (
    <div className="flex flex-col gap-2">
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-2 text-sm font-bold text-danger hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
      >
        <Trash2 size={15} strokeWidth={2} aria-hidden="true" />
        Delete this Season
      </button>

      <ConfirmDialog
        open={open}
        onCancel={() => setOpen(false)}
        onConfirm={confirmDelete}
        loading={pending}
        title={`Delete "${seasonTitle}"?`}
        body={`This removes the Season, its milestones (${counts.milestones}), activities (${counts.activities}) and their recorded outcomes and waiting notes. Your Timeline of Proof keeps the story of what happened here. This can't be undone.`}
        confirmLabel="Delete Season"
      />

      {error ? (
        <p role="alert" className="text-sm font-bold text-danger">
          {error}
        </p>
      ) : null}
    </div>
  );
}
