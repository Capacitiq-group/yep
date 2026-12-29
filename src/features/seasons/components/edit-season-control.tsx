"use client";

import { useState } from "react";
import { Pencil } from "lucide-react";

import { buttonStyles } from "@/components/ui/button";
import { EditSeasonDialog } from "@/features/seasons/components/edit-season-dialog";
import type { Season } from "@/features/seasons/types";

/**
 * "Edit details" button + dialog for one Season (Stage 07 §14): rename,
 * re-describe, change outcome/category/dates — flexible planning made
 * concrete. Rendering the trigger next to the dialog keeps the open
 * state local and obvious.
 */
export interface EditSeasonControlProps {
  season: Season;
}

export function EditSeasonControl({ season }: EditSeasonControlProps) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={buttonStyles("secondary", "sm")}
      >
        <Pencil size={15} strokeWidth={2} aria-hidden="true" />
        Edit details
      </button>
      <EditSeasonDialog season={season} open={open} onClose={() => setOpen(false)} />
    </>
  );
}
