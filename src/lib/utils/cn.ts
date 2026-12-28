import { extendTailwindMerge } from "tailwind-merge";

/**
 * Class-name joiner with Tailwind conflict resolution.
 *
 * Stage 03 introduced component variants (Card tones, button sizes)
 * that callers can override with plain utilities (e.g. passing
 * `bg-accent-soft` to a card). Without merging, the winner would
 * depend on generated CSS order rather than intent; twMerge makes the
 * LAST class win predictably, as the Stage 01 `cn` comment planned.
 *
 * The Yep token utilities are registered explicitly so overrides
 * resolve: custom radii (rounded-card/input/button/pill) join the
 * rounding group, and ease-out-soft joins the easing group. Custom
 * colours (bg-surface, text-ink, shadow-dialog…) already resolve via
 * tailwind-merge's prefix matching.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      rounded: ["rounded-card", "rounded-input", "rounded-button", "rounded-pill"],
      ease: ["ease-out-soft"],
    },
  },
});

export function cn(
  ...classes: Array<string | number | false | null | undefined>
): string {
  return twMerge(classes.filter(Boolean).join(" "));
}
