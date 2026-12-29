import "server-only";

import { err, ok, type Result } from "@/types";

import {
  getTemplate,
  isTemplateSlug,
} from "@/features/templates/library";
import { canTransitionSeason } from "@/features/seasons/lifecycle";
import type {
  PendingTemplateSelection,
  Season,
  SeasonActivity,
  SeasonCategoryId,
  SeasonChange,
  SeasonMilestone,
  SeasonStatus,
} from "@/features/seasons/types";
import { createClient } from "@/lib/supabase/server";
import type { CreateSeasonFromSelectionInput, CreateSeasonInput, UpdateSeasonInput } from "@/lib/validation/seasons";
import type { Json, TablesUpdate } from "@/lib/supabase/database.types";
import { recordTimelineEvent } from "@/server/seasons/timeline";

/**
 * Season & Planning Engine services (Stage 07).
 *
 * Security posture (matching every other server module):
 *  - Identity arrives as a caller-provided user id, which every action
 *    derives from the verified session — the browser never supplies one.
 *  - RLS is the permission boundary; every query is ALSO explicitly
 *    scoped with `.eq("user_id", userId)` so a service bug cannot widen
 *    access beyond one user's own rows.
 *  - Ownership of child rows is verified through the parent Season
 *    before any write (a milestone/activity id from the client can only
 *    be touched when its Season belongs to the caller).
 *  - Lifecycle transitions are validated against the transition map in
 *    `src/features/seasons/lifecycle.ts` — contradictory states are
 *    impossible from the product.
 *  - History is preserved: lifecycle changes and deletions never destroy
 *    recorded progress.
 */

/* ── Row → domain mappers ───────────────────────────────────────────── */

type SeasonRow = {
  id: string;
  user_id: string;
  title: string;
  description: string | null;
  outcome: string | null;
  category: SeasonCategoryId;
  custom_category: string | null;
  start_date: string;
  target_date: string | null;
  review_date: string | null;
  status: SeasonStatus;
  template_id: string | null;
  template_selection_id: string | null;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

function toSeason(row: SeasonRow): Season {
  return {
    id: row.id,
    userId: row.user_id,
    title: row.title,
    description: row.description,
    outcome: row.outcome,
    category: row.category,
    customCategory: row.custom_category,
    startDate: row.start_date,
    targetDate: row.target_date,
    reviewDate: row.review_date,
    status: row.status,
    templateId: row.template_id,
    templateSelectionId: row.template_selection_id,
    completedAt: row.completed_at,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

type MilestoneRow = {
  id: string;
  season_id: string;
  title: string;
  description: string | null;
  target_date: string | null;
  position: number;
  status: "active" | "completed";
  completed_at: string | null;
};

function toMilestone(row: MilestoneRow): SeasonMilestone {
  return {
    id: row.id,
    seasonId: row.season_id,
    title: row.title,
    description: row.description,
    targetDate: row.target_date,
    position: row.position,
    status: row.status,
    completedAt: row.completed_at,
  };
}

type ActivityRow = {
  id: string;
  season_id: string;
  milestone_id: string | null;
  parent_activity_id: string | null;
  title: string;
  description: string | null;
  due_date: string | null;
  estimated_minutes: number | null;
  priority: "low" | "normal" | "high";
  status: "todo" | "done" | "paused" | "waiting" | "cancelled";
  position: number;
  completed_at: string | null;
};

function toActivity(row: ActivityRow): SeasonActivity {
  return {
    id: row.id,
    seasonId: row.season_id,
    milestoneId: row.milestone_id,
    parentActivityId: row.parent_activity_id,
    title: row.title,
    description: row.description,
    dueDate: row.due_date,
    estimatedMinutes: row.estimated_minutes,
    priority: row.priority,
    status: row.status,
    position: row.position,
    completedAt: row.completed_at,
  };
}

type ChangeRow = {
  id: string;
  season_id: string;
  kind: "plot_twist" | "adjustment";
  summary: string;
  adjustments: Json;
  created_at: string;
};

function toChange(row: ChangeRow): SeasonChange {
  return {
    id: row.id,
    seasonId: row.season_id,
    kind: row.kind,
    summary: row.summary,
    adjustments: (row.adjustments ?? {}) as Record<string, unknown>,
    createdAt: row.created_at,
  };
}

/* ── Reads ──────────────────────────────────────────────────────────── */

export interface SeasonSummary {
  season: Season;
  milestoneCount: number;
  milestonesDone: number;
  activityCount: number;
  activitiesDone: number;
  activitiesOpen: number;
}

export async function getSeason(userId: string, seasonId: string): Promise<Season | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("seasons")
    .select("*")
    .eq("user_id", userId)
    .eq("id", seasonId)
    .maybeSingle();
  if (error) {
    console.error(`[seasons] getSeason failed: ${error.message}`);
    return null;
  }
  return data ? toSeason(data as SeasonRow) : null;
}

export async function listSeasons(userId: string): Promise<SeasonSummary[]> {
  const supabase = await createClient();

  const { data: seasonRows, error } = await supabase
    .from("seasons")
    .select("*")
    .eq("user_id", userId)
    .order("updated_at", { ascending: false });
  if (error) {
    console.error(`[seasons] listSeasons failed: ${error.message}`);
    return [];
  }
  const seasons = (seasonRows ?? []).map((row) => toSeason(row as SeasonRow));
  if (seasons.length === 0) return [];

  const { data: milestoneRows } = await supabase
    .from("season_milestones")
    .select("season_id, status")
    .eq("user_id", userId);
  const { data: activityRows } = await supabase
    .from("season_activities")
    .select("season_id, status")
    .eq("user_id", userId);

  const milestoneStats = new Map<string, { total: number; done: number }>();
  for (const row of milestoneRows ?? []) {
    const rowType = row as { season_id: string; status: string };
    const stats = milestoneStats.get(rowType.season_id) ?? { total: 0, done: 0 };
    stats.total += 1;
    if (rowType.status === "completed") stats.done += 1;
    milestoneStats.set(rowType.season_id, stats);
  }

  const activityStats = new Map<string, { total: number; done: number; open: number }>();
  for (const row of activityRows ?? []) {
    const rowType = row as { season_id: string; status: string };
    const stats = activityStats.get(rowType.season_id) ?? { total: 0, done: 0, open: 0 };
    stats.total += 1;
    if (rowType.status === "done") stats.done += 1;
    if (rowType.status === "todo" || rowType.status === "waiting") stats.open += 1;
    activityStats.set(rowType.season_id, stats);
  }

  return seasons.map((season) => {
    const milestones = milestoneStats.get(season.id) ?? { total: 0, done: 0 };
    const activities = activityStats.get(season.id) ?? { total: 0, done: 0, open: 0 };
    return {
      season,
      milestoneCount: milestones.total,
      milestonesDone: milestones.done,
      activityCount: activities.total,
      activitiesDone: activities.done,
      activitiesOpen: activities.open,
    };
  });
}

export interface SeasonDetail {
  season: Season;
  milestones: SeasonMilestone[];
  activities: SeasonActivity[];
  /** Active Waiting Room records for this season's activities. */
  waitingOn: Array<{ activityId: string; reason: string; involved: string | null; expectedFollowUp: string | null }>;
  /** Most recent outcome per activity (the honest last word). */
  latestOutcomes: Map<string, { outcome: string; note: string | null; achieved: string | null; remaining: string | null; recordedAt: string }>;
  changes: SeasonChange[];
}

export async function getSeasonDetail(
  userId: string,
  seasonId: string
): Promise<SeasonDetail | null> {
  const season = await getSeason(userId, seasonId);
  if (!season) return null;

  const supabase = await createClient();

  const { data: milestoneRows } = await supabase
    .from("season_milestones")
    .select("*")
    .eq("user_id", userId)
    .eq("season_id", seasonId)
    .order("position", { ascending: true });
  const { data: activityRows } = await supabase
    .from("season_activities")
    .select("*")
    .eq("user_id", userId)
    .eq("season_id", seasonId)
    .order("position", { ascending: true });
  const { data: changeRows } = await supabase
    .from("season_changes")
    .select("*")
    .eq("user_id", userId)
    .eq("season_id", seasonId)
    .order("created_at", { ascending: false })
    .limit(20);

  const milestones = (milestoneRows ?? []).map((row) => toMilestone(row as MilestoneRow));
  const activities = (activityRows ?? []).map((row) => toActivity(row as ActivityRow));
  const activityIds = activities.map((activity) => activity.id);

  let waitingOn: SeasonDetail["waitingOn"] = [];
  const latestOutcomes = new Map<string, SeasonDetail["latestOutcomes"] extends Map<string, infer V> ? V : never>();

  if (activityIds.length > 0) {
    const { data: waitingRows } = await supabase
      .from("activity_waiting_on")
      .select("activity_id, reason, involved, expected_follow_up")
      .eq("user_id", userId)
      .eq("status", "waiting")
      .in("activity_id", activityIds);
    waitingOn = (waitingRows ?? []).map((row) => {
      const rowType = row as { activity_id: string; reason: string; involved: string | null; expected_follow_up: string | null };
      return {
        activityId: rowType.activity_id,
        reason: rowType.reason,
        involved: rowType.involved,
        expectedFollowUp: rowType.expected_follow_up,
      };
    });

    const { data: outcomeRows } = await supabase
      .from("activity_outcomes")
      .select("activity_id, outcome, note, achieved, remaining, recorded_at")
      .eq("user_id", userId)
      .in("activity_id", activityIds)
      .order("recorded_at", { ascending: false });
    for (const row of outcomeRows ?? []) {
      const rowType = row as {
        activity_id: string;
        outcome: string;
        note: string | null;
        achieved: string | null;
        remaining: string | null;
        recorded_at: string;
      };
      if (!latestOutcomes.has(rowType.activity_id)) {
        latestOutcomes.set(rowType.activity_id, {
          outcome: rowType.outcome,
          note: rowType.note,
          achieved: rowType.achieved,
          remaining: rowType.remaining,
          recordedAt: rowType.recorded_at,
        });
      }
    }
  }

  return {
    season,
    milestones,
    activities,
    waitingOn,
    latestOutcomes: latestOutcomes as Map<string, { outcome: string; note: string | null; achieved: string | null; remaining: string | null; recordedAt: string }>,
    changes: (changeRows ?? []).map((row) => toChange(row as ChangeRow)),
  };
}

/* ── Creation ───────────────────────────────────────────────────────── */

export interface CreateSeasonResult {
  seasonId: string;
  /** True when this submission had already been processed (retry/refresh). */
  deduped: boolean;
}

function blankOrNull(value: string | undefined): string | null {
  return value && value.length > 0 ? value : null;
}

async function findSeasonBySubmissionKey(
  userId: string,
  submissionKey: string | undefined
): Promise<string | null> {
  if (!submissionKey) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("seasons")
    .select("id")
    .eq("user_id", userId)
    .eq("submission_key", submissionKey)
    .maybeSingle();
  return (data as { id: string } | null)?.id ?? null;
}

async function nextPosition(
  userId: string,
  seasonId: string,
  milestoneId: string | null
): Promise<number> {
  const supabase = await createClient();
  let query = supabase
    .from("season_activities")
    .select("position")
    .eq("user_id", userId)
    .eq("season_id", seasonId);
  query = milestoneId === null
    ? query.is("milestone_id", null)
    : query.eq("milestone_id", milestoneId);
  const { data } = await query.order("position", { ascending: false }).limit(1);
  const row = (data as Array<{ position: number }> | null)?.[0];
  return (row?.position ?? -1) + 1;
}

/**
 * "Build my own" Season creation (§10 Option B). Milestones are
 * optional — a simple Season with activities and no formal milestone
 * structure is fully supported. Duplicate submissions (refresh, retry)
 * return the original Season via the submission key.
 */
export async function createSeasonFromScratch(
  userId: string,
  input: CreateSeasonInput
): Promise<Result<CreateSeasonResult, string>> {
  const existing = await findSeasonBySubmissionKey(userId, input.submissionKey);
  if (existing) return ok({ seasonId: existing, deduped: true });

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("seasons")
    .insert({
      user_id: userId,
      title: input.title,
      description: blankOrNull(input.description),
      outcome: blankOrNull(input.outcome),
      category: input.category,
      custom_category: input.category === "custom" ? blankOrNull(input.customCategory) : null,
      start_date: input.startDate,
      target_date: blankOrNull(input.targetDate),
      status: "active" as SeasonStatus,
      submission_key: input.submissionKey || null,
    })
    .select("id")
    .single();

  if (error) {
    console.error(`[seasons] createSeasonFromScratch failed: ${error.message}`);
    if (error.code === "23505") {
      // Lost a race against the same submission key — fetch the winner.
      const raceWinner = await findSeasonBySubmissionKey(userId, input.submissionKey);
      if (raceWinner) return ok({ seasonId: raceWinner, deduped: true });
    }
    return err("We couldn't create your Season just now. Try again in a moment.");
  }

  const seasonId = (data as { id: string }).id;

  // Milestones are optional; they start active.
  const milestoneTitles = input.milestones ?? [];
  if (milestoneTitles.length > 0) {
    const { error: milestoneError } = await supabase.from("season_milestones").insert(
      milestoneTitles.map((title, index) => ({
        season_id: seasonId,
        user_id: userId,
        title,
        position: index,
      }))
    );
    if (milestoneError) {
      console.error(`[seasons] milestone insert failed: ${milestoneError.message}`);
    }
  }

  await recordTimelineEvent(userId, "season_created", {
    seasonId,
    metadata: { season_title: input.title, created_via: "build_own" },
  });

  return ok({ seasonId, deduped: false });
}

/**
 * Template → Season creation (§11). The Stage 06 selection row carries
 * the personalised snapshot (name, outcome, dates, kept ids); this
 * service expands it against the version-controlled catalogue into real
 * milestones and activities. The shared template is NEVER modified —
 * every written row is the user's own. The selection is flipped to
 * 'converted' through the SECURITY DEFINER RPC (the only writer of that
 * status), and the whole flow is idempotent per submission key.
 */
export async function createSeasonFromSelection(
  userId: string,
  input: CreateSeasonFromSelectionInput
): Promise<Result<CreateSeasonResult, string>> {
  const existing = await findSeasonBySubmissionKey(userId, input.submissionKey);
  if (existing) return ok({ seasonId: existing, deduped: true });

  // Load the caller's OWN selection (RLS-scoped read).
  const supabase = await createClient();
  const { data: selectionRow, error: selectionError } = await supabase
    .from("user_template_selections")
    .select("id, template_id, status")
    .eq("user_id", userId)
    .eq("id", input.selectionId)
    .maybeSingle();

  if (selectionError || !selectionRow) {
    console.error(`[seasons] selection read failed: ${selectionError?.message ?? "not found"}`);
    return err("That saved selection doesn't exist anymore.");
  }
  const selection = selectionRow as { id: string; template_id: string; status: string };

  // An already-converted selection still points at its Season.
  if (selection.status === "converted") {
    const { data: seasonRow } = await supabase
      .from("seasons")
      .select("id")
      .eq("user_id", userId)
      .eq("template_selection_id", selection.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const seasonId = (seasonRow as { id: string } | null)?.id;
    if (seasonId) return ok({ seasonId, deduped: true });
    return err("This selection has already been turned into a Season.");
  }

  const template = isTemplateSlug(selection.template_id) ? getTemplate(selection.template_id) : undefined;
  if (!template) {
    return err("The template behind this selection is no longer in the library — build your own instead.");
  }

  // Validate milestone/activity membership: the selection stores
  // template item ids; the client submits back personalised titles.
  // Membership was already enforced when the selection was SAVED
  // (validateSelectionBelongsToTemplate in Stage 06), so titles here
  // are user-authored copy, not catalogue references.

  // Create the Season shell first; its provenance points at the template
  // AND the selection snapshot.
  const { data: seasonData, error: seasonError } = await supabase
    .from("seasons")
    .insert({
      user_id: userId,
      title: input.title,
      description: blankOrNull(input.description),
      outcome: blankOrNull(input.outcome),
      category: input.category,
      custom_category: input.category === "custom" ? blankOrNull(input.customCategory) : null,
      start_date: input.startDate,
      target_date: blankOrNull(input.targetDate),
      status: "active" as SeasonStatus,
      template_id: template.slug,
      template_selection_id: selection.id,
      submission_key: input.submissionKey || null,
    })
    .select("id")
    .single();

  if (seasonError) {
    console.error(`[seasons] createSeasonFromSelection failed: ${seasonError.message}`);
    if (seasonError.code === "23505") {
      const raceWinner = await findSeasonBySubmissionKey(userId, input.submissionKey);
      if (raceWinner) return ok({ seasonId: raceWinner, deduped: true });
    }
    return err("We couldn't create your Season just now. Try again in a moment.");
  }

  const seasonId = (seasonData as { id: string }).id;

  // Milestones: the draft form submits the titles the user kept and
  // personalised (already resolved from the catalogue by
  // getSelectionForCreation). Each becomes a real milestone row.
  const insertedMilestones = new Map<string, string>(); // title → row id
  if (input.milestones.length > 0) {
    const { data: inserted, error: milestoneError } = await supabase
      .from("season_milestones")
      .insert(
        input.milestones.map((title, index) => ({
          season_id: seasonId,
          user_id: userId,
          title,
          position: index,
        }))
      )
      .select("id, title");
    if (milestoneError) {
      console.error(`[seasons] milestone insert failed: ${milestoneError.message}`);
    } else {
      // Map by title so activities can attach (titles are unique in the
      // draft form; duplicates within the draft collapse harmlessly).
      for (const row of (inserted ?? []) as Array<{ id: string; title: string }>) {
        if (!insertedMilestones.has(row.title)) {
          insertedMilestones.set(row.title, row.id);
        }
      }
    }
  }

  // Activities: attach to the matching milestone row, or stand alone.
  if (input.activities.length > 0) {
    const { error: activityError } = await supabase.from("season_activities").insert(
      input.activities.map((activity, index) => ({
        season_id: seasonId,
        milestone_id: insertedMilestones.get(activity.milestone) ?? null,
        user_id: userId,
        title: activity.title,
        position: index,
      }))
    );
    if (activityError) {
      console.error(`[seasons] activity insert failed: ${activityError.message}`);
    }
  }

  // Mark the Stage 06 selection converted — the SECURITY DEFINER RPC is
  // the only writer of that status (JWT identity, ownership enforced).
  const { error: convertError } = await supabase.rpc("mark_template_selection_converted", {
    p_selection_id: selection.id,
  });
  if (convertError) {
    console.error(`[seasons] mark converted failed: ${convertError.message}`);
  }

  await recordTimelineEvent(userId, "season_created", {
    seasonId,
    metadata: {
      season_title: input.title,
      created_via: "template",
      template_id: template.slug,
      template_name: template.name,
    },
  });

  return ok({ seasonId, deduped: false });
}

/* ── Editing & lifecycle (§14, §15) ─────────────────────────────────── */

export async function updateSeasonDetails(
  userId: string,
  input: UpdateSeasonInput
): Promise<Result<true, string>> {
  const season = await getSeason(userId, input.seasonId);
  if (!season) return err("That Season doesn't exist.");

  const supabase = await createClient();
  const { error } = await supabase
    .from("seasons")
    .update({
      title: input.title,
      description: blankOrNull(input.description),
      outcome: blankOrNull(input.outcome),
      category: input.category,
      custom_category: input.category === "custom" ? blankOrNull(input.customCategory) : null,
      start_date: input.startDate,
      target_date: blankOrNull(input.targetDate),
      review_date: blankOrNull(input.reviewDate),
    })
    .eq("user_id", userId)
    .eq("id", input.seasonId);

  if (error) {
    console.error(`[seasons] updateDetails failed: ${error.message}`);
    return err("We couldn't save your changes just now. Try again in a moment.");
  }
  return ok(true);
}

/**
 * A target/review date passing is never a failure: lifecycle changes
 * are explicit user decisions, never automatic, and no transition ever
 * erases records.
 */
export async function setSeasonStatus(
  userId: string,
  seasonId: string,
  status: SeasonStatus
): Promise<Result<true, string>> {
  const season = await getSeason(userId, seasonId);
  if (!season) return err("That Season doesn't exist.");

  if (season.status === status) return ok(true);

  if (!canTransitionSeason(season.status, status)) {
    return err(`A ${season.status} Season can't move straight to ${status}.`);
  }

  const supabase = await createClient();
  const patch: Partial<TablesUpdate<"seasons">> = { status };
  if (status === "completed") patch.completed_at = new Date().toISOString();
  if (season.status === "completed" && status !== "completed") {
    // Reopening keeps history: the original completion lives on as a
    // timeline event; the column resets so the Season is genuinely open.
    patch.completed_at = null;
  }

  const { error } = await supabase
    .from("seasons")
    .update(patch)
    .eq("user_id", userId)
    .eq("id", seasonId);

  if (error) {
    console.error(`[seasons] setStatus failed: ${error.message}`);
    return err("We couldn't update the Season just now. Try again in a moment.");
  }

  const eventType: Record<SeasonStatus, Parameters<typeof recordTimelineEvent>[1] | undefined> = {
    draft: undefined,
    active: season.status === "completed" ? "season_reopened" : "season_resumed",
    paused: "season_paused",
    waiting: undefined,
    completed: "season_completed",
    archived: undefined,
    abandoned: "season_abandoned",
  };
  const event = eventType[status];
  if (event) {
    await recordTimelineEvent(userId, event, {
      seasonId,
      metadata: { season_title: season.title, from_status: season.status },
    });
  }

  return ok(true);
}

/**
 * Season deletion is explicit and explained (§27): milestones,
 * activities, outcomes, waiting records and change history go with it;
 * Timeline of Proof events survive with their season link cleared, so
 * the story never loses what actually happened.
 */
export async function deleteSeason(userId: string, seasonId: string): Promise<Result<true, string>> {
  const season = await getSeason(userId, seasonId);
  if (!season) return err("That Season doesn't exist.");

  const supabase = await createClient();
  const { error } = await supabase
    .from("seasons")
    .delete()
    .eq("user_id", userId)
    .eq("id", seasonId);

  if (error) {
    console.error(`[seasons] delete failed: ${error.message}`);
    return err("We couldn't delete the Season just now. Try again in a moment.");
  }
  return ok(true);
}

/* ── Milestones (§12) ───────────────────────────────────────────────── */

export async function createMilestone(
  userId: string,
  seasonId: string,
  title: string,
  description: string | null,
  targetDate: string | null
): Promise<Result<string, string>> {
  const season = await getSeason(userId, seasonId);
  if (!season) return err("That Season doesn't exist.");

  const supabase = await createClient();
  const { data: lastRow } = await supabase
    .from("season_milestones")
    .select("position")
    .eq("user_id", userId)
    .eq("season_id", seasonId)
    .order("position", { ascending: false })
    .limit(1);
  const position = ((lastRow as Array<{ position: number }> | null)?.[0]?.position ?? -1) + 1;

  const { data, error } = await supabase
    .from("season_milestones")
    .insert({ season_id: seasonId, user_id: userId, title, description, target_date: targetDate, position })
    .select("id")
    .single();

  if (error) {
    console.error(`[seasons] createMilestone failed: ${error.message}`);
    return err("We couldn't add the milestone just now. Try again in a moment.");
  }
  return ok((data as { id: string }).id);
}

export async function updateMilestone(
  userId: string,
  milestoneId: string,
  title: string,
  description: string | null,
  targetDate: string | null
): Promise<Result<true, string>> {
  const supabase = await createClient();
  // Ownership: the update only matches the caller's own row (RLS is the
  // boundary; the explicit eq makes intent unmistakable).
  const { error } = await supabase
    .from("season_milestones")
    .update({ title, description, target_date: targetDate })
    .eq("user_id", userId)
    .eq("id", milestoneId);

  if (error) {
    console.error(`[seasons] updateMilestone failed: ${error.message}`);
    return err("We couldn't save the milestone just now. Try again in a moment.");
  }
  return ok(true);
}

export async function deleteMilestone(userId: string, milestoneId: string): Promise<Result<true, string>> {
  const supabase = await createClient();
  // Activities survive (milestone_id → NULL by the FK); recorded
  // outcomes survive with them.
  const { error } = await supabase
    .from("season_milestones")
    .delete()
    .eq("user_id", userId)
    .eq("id", milestoneId);

  if (error) {
    console.error(`[seasons] deleteMilestone failed: ${error.message}`);
    return err("We couldn't remove the milestone just now. Try again in a moment.");
  }
  return ok(true);
}

export async function setMilestoneStatus(
  userId: string,
  milestoneId: string,
  status: "active" | "completed"
): Promise<Result<true, string>> {
  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("season_milestones")
    .select("id, season_id, title, status")
    .eq("user_id", userId)
    .eq("id", milestoneId)
    .maybeSingle();
  const milestone = existing as { id: string; season_id: string; title: string; status: string } | null;
  if (!milestone) return err("That milestone doesn't exist.");
  if (milestone.status === status) return ok(true);

  const patch: Partial<TablesUpdate<"season_milestones">> = { status };
  if (status === "completed") patch.completed_at = new Date().toISOString();
  else patch.completed_at = null;

  const { error } = await supabase
    .from("season_milestones")
    .update(patch)
    .eq("user_id", userId)
    .eq("id", milestoneId);

  if (error) {
    console.error(`[seasons] setMilestoneStatus failed: ${error.message}`);
    return err("We couldn't update the milestone just now. Try again in a moment.");
  }

  if (status === "completed") {
    await recordTimelineEvent(userId, "milestone_completed", {
      seasonId: milestone.season_id,
      metadata: { milestone_title: milestone.title },
    });
  }
  return ok(true);
}

/** Swap positions with the neighbour in the requested direction. */
export async function moveMilestone(
  userId: string,
  milestoneId: string,
  direction: "up" | "down"
): Promise<Result<true, string>> {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("season_milestones")
    .select("id, season_id, position, title")
    .eq("user_id", userId)
    .order("position", { ascending: true });

  const milestones = (rows ?? []) as Array<{ id: string; season_id: string; position: number; title: string }>;
  const target = milestones.find((m) => m.id === milestoneId);
  if (!target) return err("That milestone doesn't exist.");

  const siblings = milestones
    .filter((m) => m.season_id === target.season_id)
    .sort((a, b) => a.position - b.position);
  const index = siblings.findIndex((m) => m.id === milestoneId);
  const swapIndex = direction === "up" ? index - 1 : index + 1;
  if (swapIndex < 0 || swapIndex >= siblings.length) return ok(true); // already at the edge

  const neighbour = siblings[swapIndex];
  // Capture BEFORE the first write — the row objects are shared
  // references and the first update must not bleed into the second.
  const targetPosition = target.position;
  const neighbourPosition = neighbour.position;
  const { error: errorA } = await supabase
    .from("season_milestones")
    .update({ position: neighbourPosition })
    .eq("user_id", userId)
    .eq("id", target.id);
  const { error: errorB } = await supabase
    .from("season_milestones")
    .update({ position: targetPosition })
    .eq("user_id", userId)
    .eq("id", neighbour.id);

  if (errorA || errorB) {
    console.error(`[seasons] moveMilestone failed: ${errorA?.message ?? ""} ${errorB?.message ?? ""}`);
    return err("We couldn't reorder the milestones just now.");
  }
  return ok(true);
}

/* ── Activities (§13) ───────────────────────────────────────────────── */

export async function createActivity(
  userId: string,
  input: {
    seasonId: string;
    milestoneId: string | null;
    title: string;
    description: string | null;
    dueDate: string | null;
    estimatedMinutes: number | null;
    priority: "low" | "normal" | "high";
  }
): Promise<Result<string, string>> {
  const season = await getSeason(userId, input.seasonId);
  if (!season) return err("That Season doesn't exist.");

  const supabase = await createClient();
  const position = await nextPosition(userId, input.seasonId, input.milestoneId);

  const { data, error } = await supabase
    .from("season_activities")
    .insert({
      season_id: input.seasonId,
      milestone_id: input.milestoneId,
      user_id: userId,
      title: input.title,
      description: input.description,
      due_date: input.dueDate,
      estimated_minutes: input.estimatedMinutes,
      priority: input.priority,
      position,
    })
    .select("id")
    .single();

  if (error) {
    console.error(`[seasons] createActivity failed: ${error.message}`);
    return err("We couldn't add the activity just now. Try again in a moment.");
  }
  return ok((data as { id: string }).id);
}

export async function updateActivity(
  userId: string,
  input: {
    activityId: string;
    milestoneId: string | null;
    title: string;
    description: string | null;
    dueDate: string | null;
    estimatedMinutes: number | null;
    priority: "low" | "normal" | "high";
  }
): Promise<Result<true, string>> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("season_activities")
    .update({
      milestone_id: input.milestoneId,
      title: input.title,
      description: input.description,
      due_date: input.dueDate,
      estimated_minutes: input.estimatedMinutes,
      priority: input.priority,
    })
    .eq("user_id", userId)
    .eq("id", input.activityId);

  if (error) {
    console.error(`[seasons] updateActivity failed: ${error.message}`);
    return err("We couldn't save the activity just now. Try again in a moment.");
  }
  return ok(true);
}

export async function deleteActivity(userId: string, activityId: string): Promise<Result<true, string>> {
  const supabase = await createClient();
  // Outcomes cascade with the activity; timeline events survive with
  // their metadata snapshots.
  const { error } = await supabase
    .from("season_activities")
    .delete()
    .eq("user_id", userId)
    .eq("id", activityId);

  if (error) {
    console.error(`[seasons] deleteActivity failed: ${error.message}`);
    return err("We couldn't remove the activity just now. Try again in a moment.");
  }
  return ok(true);
}

/** Pause / resume / drop an activity without destroying its records. */
export async function setActivityStatus(
  userId: string,
  activityId: string,
  status: "todo" | "paused" | "cancelled"
): Promise<Result<true, string>> {
  const supabase = await createClient();
  const { error } = await supabase
    .from("season_activities")
    .update({ status })
    .eq("user_id", userId)
    .eq("id", activityId);

  if (error) {
    console.error(`[seasons] setActivityStatus failed: ${error.message}`);
    return err("We couldn't update the activity just now. Try again in a moment.");
  }
  return ok(true);
}

/** Reorder within its (season, milestone) bucket. */
export async function moveActivity(
  userId: string,
  activityId: string,
  direction: "up" | "down"
): Promise<Result<true, string>> {
  const supabase = await createClient();
  const { data: rows } = await supabase
    .from("season_activities")
    .select("id, season_id, milestone_id, position")
    .eq("user_id", userId);

  const activities = (rows ?? []) as Array<{ id: string; season_id: string; milestone_id: string | null; position: number }>;
  const target = activities.find((a) => a.id === activityId);
  if (!target) return err("That activity doesn't exist.");

  const bucket = activities
    .filter(
      (a) =>
        a.season_id === target.season_id &&
        (a.milestone_id ?? null) === (target.milestone_id ?? null)
    )
    .sort((a, b) => a.position - b.position);
  const index = bucket.findIndex((a) => a.id === activityId);
  const swapIndex = direction === "up" ? index - 1 : index + 1;
  if (swapIndex < 0 || swapIndex >= bucket.length) return ok(true);

  const neighbour = bucket[swapIndex];
  // Capture BEFORE the first write (shared references — see
  // moveMilestone).
  const targetPosition = target.position;
  const neighbourPosition = neighbour.position;
  const { error: errorA } = await supabase
    .from("season_activities")
    .update({ position: neighbourPosition })
    .eq("user_id", userId)
    .eq("id", target.id);
  const { error: errorB } = await supabase
    .from("season_activities")
    .update({ position: targetPosition })
    .eq("user_id", userId)
    .eq("id", neighbour.id);

  if (errorA || errorB) {
    console.error(`[seasons] moveActivity failed: ${errorA?.message ?? ""} ${errorB?.message ?? ""}`);
    return err("We couldn't reorder the activities just now.");
  }
  return ok(true);
}

/* ── Stage 06 selections awaiting conversion ────────────────────────── */

export async function listPendingSelections(userId: string): Promise<PendingTemplateSelection[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("user_template_selections")
    .select("id, template_id, template_name_snapshot, plan_name, created_at")
    .eq("user_id", userId)
    .eq("status", "selected")
    .order("created_at", { ascending: false })
    .limit(12);

  if (error) {
    console.error(`[seasons] listPendingSelections failed: ${error.message}`);
    return [];
  }

  return (data ?? []).map((row) => {
    const rowType = row as {
      id: string;
      template_id: string;
      template_name_snapshot: string;
      plan_name: string;
      created_at: string;
    };
    return {
      id: rowType.id,
      templateId: rowType.template_id,
      templateName: rowType.template_name_snapshot,
      planName: rowType.plan_name,
      createdAt: rowType.created_at,
    };
  });
}

export interface SelectionForCreation {
  selectionId: string;
  templateId: string;
  planName: string;
  desiredOutcome: string | null;
  targetDate: string | null;
  /** Milestone titles (personalised ids resolved via the catalogue). */
  milestones: string[];
  /** Activities with the milestone title they belong to ("" = none). */
  activities: Array<{ title: string; milestone: string }>;
  seasonIdIfConverted: string | null;
}

/**
 * Resolve a saved selection into a creation draft. Kept template item
 * ids are expanded through the version-controlled catalogue — the same
 * snapshot logic the Stage 06 preview shows.
 */
export async function getSelectionForCreation(
  userId: string,
  selectionId: string
): Promise<Result<SelectionForCreation, string>> {
  const supabase = await createClient();
  const { data: selectionRow, error } = await supabase
    .from("user_template_selections")
    .select("id, template_id, template_name_snapshot, plan_name, desired_outcome, target_date, milestones, activities, status")
    .eq("user_id", userId)
    .eq("id", selectionId)
    .maybeSingle();

  if (error || !selectionRow) {
    console.error(`[seasons] getSelectionForCreation failed: ${error?.message ?? "not found"}`);
    return err("That saved selection doesn't exist anymore.");
  }

  const selection = selectionRow as {
    id: string;
    template_id: string;
    template_name_snapshot: string;
    plan_name: string;
    desired_outcome: string | null;
    target_date: string | null;
    milestones: string[];
    activities: string[];
    status: string;
  };

  if (selection.status === "converted") {
    const { data: seasonRow } = await supabase
      .from("seasons")
      .select("id")
      .eq("user_id", userId)
      .eq("template_selection_id", selection.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const seasonId = (seasonRow as { id: string } | null)?.id;
    return ok({
      selectionId: selection.id,
      templateId: selection.template_id,
      planName: selection.plan_name,
      desiredOutcome: selection.desired_outcome,
      targetDate: selection.target_date,
      milestones: [],
      activities: [],
      seasonIdIfConverted: seasonId ?? null,
    });
  }

  const template = isTemplateSlug(selection.template_id) ? getTemplate(selection.template_id) : undefined;
  if (!template) {
    return err("The template behind this selection is no longer in the library — build your own instead.");
  }

  const milestoneById = new Map(template.milestones.map((m) => [m.id, m]));
  const keptMilestones = selection.milestones
    .map((id) => milestoneById.get(id))
    .filter((m): m is NonNullable<typeof m> => Boolean(m));
  const milestoneTitleById = new Map(keptMilestones.map((m) => [m.id, m.title]));
  // Milestones the user kept, but that are no longer in the catalogue
  // (template edits): keep them by id as titles so nothing is lost.
  const orphanMilestoneTitles = selection.milestones
    .filter((id) => !milestoneById.has(id))
    .map((id) => id.replace(/_/g, " "));

  const milestones = [...keptMilestones.map((m) => m.title), ...orphanMilestoneTitles];

  const activityById = new Map(template.activities.map((a) => [a.id, a]));
  const activities: Array<{ title: string; milestone: string }> = [];
  for (const id of selection.activities) {
    const activity = activityById.get(id);
    if (!activity) continue;
    activities.push({
      title: activity.title,
      milestone: milestoneTitleById.get(activity.milestoneId) ?? "",
    });
  }

  return ok({
    selectionId: selection.id,
    templateId: template.slug,
    planName: selection.plan_name,
    desiredOutcome: selection.desired_outcome,
    targetDate: selection.target_date,
    milestones,
    activities,
    seasonIdIfConverted: null,
  });
}
