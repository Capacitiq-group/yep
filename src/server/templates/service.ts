import "server-only";

import { err, ok, type Result } from "@/types";
import { getTemplate, isTemplateSlug } from "@/features/templates/library";
import type { TemplateSelectionInput } from "@/lib/validation/templates";
import { validateSelectionBelongsToTemplate } from "@/lib/validation/templates";
import { createClient } from "@/lib/supabase/server";

/**
 * Template Library services (Stage 06): favourites and saved,
 * personalised template selections.
 *
 * Security posture (matching the onboarding services):
 *  - Identity arrives as a caller-provided user id, which every action
 *    derives from the verified session — the browser never supplies one.
 *  - RLS on both tables is the permission boundary; every query is also
 *    explicitly scoped with `.eq("user_id", userId)` so a service bug
 *    cannot widen access beyond one row of one user.
 *  - Template definitions are seed data with no write path — a user can
 *    only ever create personalised copies of them.
 *  - Failures return `Result` with honest, human copy; raw database
 *    errors stay in the server log.
 */

/* ── Favourites ─────────────────────────────────────────────────────── */

export async function listFavouriteSlugs(userId: string): Promise<Set<string>> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("template_favourites")
    .select("template_id")
    .eq("user_id", userId);

  if (error) {
    console.error("[templates] listFavouriteSlugs failed:", error.message);
    // Fail closed as "no favourites" — the UI renders the catalogue
    // without the favourites rail instead of breaking.
    return new Set();
  }
  return new Set((data ?? []).map((row) => row.template_id as string));
}

export async function addFavourite(
  userId: string,
  templateId: string
): Promise<Result<{ favourite: true }, string>> {
  if (!isTemplateSlug(templateId)) {
    return err("That template doesn't exist.");
  }
  const supabase = await createClient();
  const { error } = await supabase.from("template_favourites").upsert({
    user_id: userId,
    template_id: templateId,
  });

  if (error) {
    console.error("[templates] addFavourite failed:", error.message);
    return err("We couldn't save that favourite just now. Try again in a moment.");
  }
  return ok({ favourite: true });
}

export async function removeFavourite(
  userId: string,
  templateId: string
): Promise<Result<{ favourite: false }, string>> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("template_favourites")
    .delete()
    .eq("user_id", userId)
    .eq("template_id", templateId);

  if (error) {
    console.error("[templates] removeFavourite failed:", error.message);
    return err("We couldn't remove that favourite just now. Try again in a moment.");
  }
  return ok({ favourite: false });
}

/* ── Saved selections (the Stage 07 handoff) ────────────────────────── */

export interface SavedTemplateSelection {
  id: string;
  templateId: string;
  planName: string;
  createdAt: string;
}

/**
 * Persist a personalised copy of a template. The shared template is
 * never modified — every field the user chose is written to their own
 * row, keyed to the template id it came from (a snapshot, not a
 * reference the user could follow backwards into the catalogue).
 */
export async function saveTemplateSelection(
  userId: string,
  input: TemplateSelectionInput
): Promise<Result<SavedTemplateSelection, string>> {
  const template = getTemplate(input.templateId);
  if (!template) {
    return err("That template doesn't exist.");
  }

  const membership = validateSelectionBelongsToTemplate(input, template);
  if (!membership.ok) {
    return err(membership.error);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_template_selections")
    .insert({
      user_id: userId,
      template_id: template.slug,
      template_name_snapshot: template.name,
      plan_name: input.planName,
      desired_outcome: input.desiredOutcome ? input.desiredOutcome : null,
      planning_frequency: input.planningFrequency ?? null,
      target_date: input.targetDate ? input.targetDate : null,
      milestones: input.milestones,
      activities: input.activities,
    })
    .select("id, template_id, plan_name, created_at")
    .single();

  if (error) {
    console.error("[templates] saveTemplateSelection failed:", error.message);
    return err("We couldn't save your personalised template just now. Try again in a moment.");
  }

  const row = data as {
    id: string;
    template_id: string;
    plan_name: string;
    created_at: string;
  };

  return ok({
    id: row.id,
    templateId: row.template_id,
    planName: row.plan_name,
    createdAt: row.created_at,
  });
}

/**
 * Count a user's saved selections — used to keep the handoff honest
 * ("N personalised templates waiting for the plan builder") without
 * inventing plans that do not exist yet.
 */
export async function countTemplateSelections(userId: string): Promise<number> {
  const supabase = await createClient();
  const { count, error } = await supabase
    .from("user_template_selections")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId);

  if (error) {
    console.error("[templates] countTemplateSelections failed:", error.message);
    return 0;
  }
  return count ?? 0;
}
