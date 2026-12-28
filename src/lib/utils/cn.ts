/**
 * Minimal class-name joiner (clsx-equivalent, dependency-free).
 *
 * If variant collisions ever become a concern (e.g. callers overriding
 * component padding), add tailwind-merge at that point — not before.
 */
export function cn(
  ...classes: Array<string | number | false | null | undefined>
): string {
  return classes.filter(Boolean).join(" ");
}
