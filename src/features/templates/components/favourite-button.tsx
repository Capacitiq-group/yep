"use client";

import { useState, useTransition } from "react";
import { Heart } from "lucide-react";

import { IconButton, Spinner } from "@/components/ui/button";
import { toggleFavouriteAction } from "@/server/templates/actions";

/**
 * Favourite toggle for a template. Persists through the server action
 * (identity from the session, template validated against the
 * catalogue) and reports honest failure via a live region — the state
 * never lies about what was saved.
 */

export interface FavouriteButtonProps {
  templateId: string;
  templateName: string;
  initialFavourite: boolean;
  /** Compact rendering inside cards; full inside the preview header. */
  size?: "sm" | "md";
}

export function FavouriteButton({
  templateId,
  templateName,
  initialFavourite,
  size = "sm",
}: FavouriteButtonProps) {
  const [favourite, setFavourite] = useState(initialFavourite);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function toggle() {
    const next = !favourite;
    setError(null);
    startTransition(async () => {
      const result = await toggleFavouriteAction(templateId, next);
      if (result.ok && typeof result.favourite === "boolean") {
        setFavourite(result.favourite);
      } else {
        // State stays unchanged — the UI never claims a save that
        // didn't happen.
        setError(result.error ?? "That didn't save just now. Try again in a moment.");
      }
    });
  }

  const label = favourite
    ? `Remove ${templateName} from favourites`
    : `Save ${templateName} to favourites`;

  return (
    <span className="inline-flex flex-col items-center">
      <IconButton
        variant={favourite ? "primary" : "secondary"}
        size={size}
        onClick={toggle}
        aria-pressed={favourite}
        aria-label={label}
        disabled={pending}
      >
        {pending ? (
          <Spinner />
        ) : (
          <Heart
            size={18}
            strokeWidth={2}
            aria-hidden="true"
            className={favourite ? "fill-current" : undefined}
          />
        )}
      </IconButton>
      {/* Honest feedback for assistive tech and patient readers alike. */}
      <span role="status" className="sr-only">
        {error ?? (favourite ? "Saved to favourites" : "Not in favourites")}
      </span>
    </span>
  );
}
