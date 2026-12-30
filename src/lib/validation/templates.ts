/**
 * Shared validation schemas for the Template Library (Stage 06).
 *
 * The same schemas run in the client forms (UX) and the server actions
 * (security); database check constraints in migration 0004 are the
 * final backstop. Identity is never validated here — server actions
 * always re-derive the user from the verified session.
 */

import { z } from "zod";

import { planningFrequencyValues } from "@/lib/validation/onboarding";

/** Template slugs are lowercase machine ids — also enforced in the DB. */
export const templateSlugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(
    /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
    "That template reference doesn't look right."
  )
  .max(80);

/** What the user wants to call their personalised copy. */
export const planNameSchema = z
  .string()
  .trim()
  .min(1, "Give your plan a name.")
  .max(120, "Keep the name under 120 characters.");

export const outcomeSchema = z
  .string()
  .trim()
  .max(2000, "Keep the outcome under 2000 characters.")
  .optional()
  .or(z.literal(""));

/** ISO date (YYYY-MM-DD) or empty. Optional and never a deadline. */
export const targetDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Dates use the YYYY-MM-DD format.")
  .refine((value) => !Number.isNaN(Date.parse(value)), "That date isn't valid.")
  .optional()
  .or(z.literal(""));

/** Milestone / activity ids inside a template are snake_case machine ids. */
export const itemIdSchema = z
  .string()
  .trim()
  .regex(/^[a-z0-9_]{1,64}$/, "That item reference doesn't look right.");

export const templateSelectionSchema = z.object({
  templateId: templateSlugSchema,
  planName: planNameSchema,
  desiredOutcome: outcomeSchema,
  planningFrequency: z.enum(planningFrequencyValues).optional(),
  targetDate: targetDateSchema,
  milestones: z.array(itemIdSchema).max(24),
  activities: z.array(itemIdSchema).max(64),
});

export type TemplateSelectionInput = z.infer<typeof templateSelectionSchema>;

/**
 * Editing an existing personalised copy: the same content fields as
 * creation, minus the template identity — a copy can never be moved to
 * a different template, and ownership/status are never client-writable
 * (migration 0007 grants content columns only).
 */
export const templateSelectionUpdateSchema = z.object({
  planName: planNameSchema,
  desiredOutcome: outcomeSchema,
  planningFrequency: z.enum(planningFrequencyValues).optional(),
  targetDate: targetDateSchema,
  milestones: z.array(itemIdSchema).max(24),
  activities: z.array(itemIdSchema).max(64),
});

export type TemplateSelectionUpdateInput = z.infer<
  typeof templateSelectionUpdateSchema
>;

/** Payload of a favourite toggle. */
export const templateFavouriteSchema = z.object({
  templateId: templateSlugSchema,
});

export type TemplateFavouriteInput = z.infer<typeof templateFavouriteSchema>;

/**
 * Validate a template selection against its template definition:
 * every milestone/activity id the client submits must belong to the
 * referenced template. Returns a human-readable error, or the parsed
 * input.
 */
export function validateSelectionBelongsToTemplate(
  input: TemplateSelectionInput,
  template: {
    slug: string;
    milestones: { id: string }[];
    activities: { id: string }[];
  }
): { ok: true } | { ok: false; error: string } {
  if (input.templateId !== template.slug) {
    return { ok: false, error: "That template doesn't exist." };
  }
  const milestoneIds = new Set(template.milestones.map((m) => m.id));
  const activityIds = new Set(template.activities.map((a) => a.id));
  for (const id of input.milestones) {
    if (!milestoneIds.has(id)) {
      return { ok: false, error: "One of the milestones doesn't belong to this template." };
    }
  }
  for (const id of input.activities) {
    if (!activityIds.has(id)) {
      return { ok: false, error: "One of the activities doesn't belong to this template." };
    }
  }
  return { ok: true };
}
