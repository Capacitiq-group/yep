import "server-only";

import { err, ok, type Result } from "@/types";
import { getTemplate, isTemplateSlug } from "@/features/templates/library";
import type { TemplateSelectionInput, TemplateSelectionUpdateInput } from "@/lib/validation/templates";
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

  // The action layer validates with zod; this guard keeps the service
  // fail-closed even when called from a path that skipped that step.
  const planName = input.planName.trim();
  if (!planName) {
    return err("Give your plan a name.");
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
      plan_name: planName,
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

/* ── Personalised copies (Workstream 3): list, read, edit, dismiss ──── */

export type TemplateSelectionStatus = "selected" | "converted" | "dismissed";

export interface TemplateSelectionRecord {
  id: string;
  templateId: string;
  templateName: string;
  planName: string;
  desiredOutcome: string | null;
  planningFrequency: string | null;
  targetDate: string | null;
  milestones: string[];
  activities: string[];
  status: TemplateSelectionStatus;
  createdAt: string;
  updatedAt: string;
}

interface SelectionRow {
  id: string;
  template_id: string;
  template_name_snapshot: string;
  plan_name: string;
  desired_outcome: string | null;
  planning_frequency: string | null;
  target_date: string | null;
  milestones: string[] | null;
  activities: string[] | null;
  status: string;
  created_at: string;
  updated_at: string;
}

const selectionColumns = `
  id, template_id, template_name_snapshot, plan_name, desired_outcome,
  planning_frequency, target_date, milestones, activities, status,
  created_at, updated_at
`;

function toSelectionRecord(row: SelectionRow): TemplateSelectionRecord {
  return {
    id: row.id,
    templateId: row.template_id,
    templateName: row.template_name_snapshot,
    planName: row.plan_name,
    desiredOutcome: row.desired_outcome,
    planningFrequency: row.planning_frequency,
    targetDate: row.target_date,
    milestones: row.milestones ?? [],
    activities: row.activities ?? [],
    // Unknown statuses fail closed to "selected" — the honest default
    // for a copy that has not become a Season.
    status:
      row.status === "converted" || row.status === "dismissed"
        ? row.status
        : "selected",
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

/**
 * List the user's personalised copies, newest first. Rows are always
 * scoped to the caller's own id — never a client-supplied user.
 */
export async function listTemplateSelections(
  userId: string
): Promise<TemplateSelectionRecord[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_template_selections")
    .select(selectionColumns)
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("[templates] listTemplateSelections failed:", error.message);
    return [];
  }
  return ((data ?? []) as SelectionRow[]).map(toSelectionRecord);
}

/**
 * Read one of the user's personalised copies. Returns null when the
 * row does not exist OR belongs to someone else — ownership questions
 * and existence questions get the same answer.
 */
export async function getTemplateSelection(
  userId: string,
  selectionId: string
): Promise<TemplateSelectionRecord | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_template_selections")
    .select(selectionColumns)
    .eq("user_id", userId)
    .eq("id", selectionId)
    .maybeSingle();

  if (error) {
    console.error("[templates] getTemplateSelection failed:", error.message);
    return null;
  }
  return data ? toSelectionRecord(data as SelectionRow) : null;
}

/**
 * Edit the content of a personalised copy. Rules that keep the data
 * honest:
 *  - the copy must exist and belong to the caller;
 *  - a copy that already became a Season is frozen — its content was
 *    snapshot into that Season, so editing here would quietly desync
 *    the two. Users are pointed at the Season instead;
 *  - every milestone/activity id is re-validated against the ORIGINAL
 *    template the copy came from (kept ids may only ever be that
 *    template's ids — orphans are rejected, not invented).
 */
export async function updateTemplateSelection(
  userId: string,
  selectionId: string,
  input: TemplateSelectionUpdateInput
): Promise<Result<TemplateSelectionRecord, string>> {
  const existing = await getTemplateSelection(userId, selectionId);
  if (!existing) {
    return err("That personalised copy doesn't exist (or isn't yours).");
  }
  if (existing.status === "converted") {
    return err(
      "This copy already became a Season — edit the Season itself instead."
    );
  }

  const template = getTemplate(existing.templateId);
  if (!template) {
    // The template the copy came from no longer exists in the
    // catalogue. Keep the copy readable, but refuse content edits that
    // could not be re-validated against a real template.
    return err(
      "The original template is no longer in the library, so this copy can't be re-edited — its saved structure is kept as-is."
    );
  }

  // Same fail-closed guard as saveTemplateSelection: a blank name must
  // never reach the write, whatever path called this service.
  const planName = input.planName.trim();
  if (!planName) {
    return err("Give your plan a name.");
  }

  const membership = validateSelectionBelongsToTemplate(
    { templateId: existing.templateId, ...input },
    template
  );
  if (!membership.ok) {
    return err(membership.error);
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_template_selections")
    .update({
      plan_name: planName,
      desired_outcome: input.desiredOutcome ? input.desiredOutcome : null,
      planning_frequency: input.planningFrequency ?? null,
      target_date: input.targetDate ? input.targetDate : null,
      milestones: input.milestones,
      activities: input.activities,
    })
    .eq("user_id", userId)
    .eq("id", selectionId)
    .select(selectionColumns)
    .single();

  if (error) {
    console.error("[templates] updateTemplateSelection failed:", error.message);
    return err("We couldn't save your changes just now. Try again in a moment.");
  }

  return ok(toSelectionRecord(data as SelectionRow));
}

/**
 * Move a personalised copy out of the active handoff ("dismissed") or
 * bring a dismissed copy back ("selected"). Converted copies are
 * frozen — their lifecycle belongs to the Season engine.
 *
 * The status column is deliberately NOT client-writable (migration 0007
 * grants content columns only), so the transition runs through the
 * `set_template_selection_status` SECURITY DEFINER RPC, which verifies
 * ownership from the JWT, refuses converted copies and only accepts the
 * two reversible states.
 */
export async function setTemplateSelectionStatus(
  userId: string,
  selectionId: string,
  status: "selected" | "dismissed"
): Promise<Result<TemplateSelectionRecord, string>> {
  const supabase = await createClient();
  const { error } = await supabase.rpc("set_template_selection_status", {
    p_selection_id: selectionId,
    p_status: status,
  });

  if (error) {
    console.error(
      `[templates] setTemplateSelectionStatus(${status}) failed:`,
      error.message
    );
    if (error.code === "P0001") {
      return err(
        "This copy already became a Season — manage it from My Seasons instead."
      );
    }
    if (error.code === "22023") {
      return err("That copy state isn't one this app can set.");
    }
    return err("We couldn't update that copy just now. Try again in a moment.");
  }

  const updated = await getTemplateSelection(userId, selectionId);
  if (!updated) {
    // The RPC verified ownership and re-reading failed — do not pretend
    // an update happened.
    return err("We couldn't confirm that change just now. Try again in a moment.");
  }
  return ok(updated);
}

/**
 * Templates this user has recently personalised (any status), newest
 * first, deduplicated by template id. Powers the library's
 * "Recently used" rail — derived from real selections, never invented.
 */
export async function listRecentlyUsedTemplateIds(
  userId: string,
  limit = 4
): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_template_selections")
    .select("template_id, created_at")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(50);

  if (error) {
    console.error("[templates] listRecentlyUsedTemplateIds failed:", error.message);
    return [];
  }

  const seen = new Set<string>();
  for (const row of (data ?? []) as { template_id: string }[]) {
    if (seen.size >= limit) break;
    if (isTemplateSlug(row.template_id)) {
      seen.add(row.template_id);
    }
  }
  return [...seen];
}
