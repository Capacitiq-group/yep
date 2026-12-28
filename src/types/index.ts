/**
 * Shared types used across the application.
 *
 * Domain types (journeys, seasons, scenes, milestones, credits, ...)
 * are introduced with the stages that own them — never invented ahead
 * of the schema they must mirror.
 */

/** Explicit success/failure result instead of thrown control flow. */
export type Result<T, E = Error> =
  | { ok: true; data: T }
  | { ok: false; error: E };

export const ok = <T>(data: T): { ok: true; data: T } => ({ ok: true, data });

export const err = <E>(error: E): { ok: false; error: E } => ({
  ok: false,
  error,
});
