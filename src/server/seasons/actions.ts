"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { errorState, successState } from "@/lib/auth/action-state";
import type { FormActionState } from "@/lib/auth/action-state";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { getProfile } from "@/server/auth/profile-service";
import { getSessionUser } from "@/server/auth/session";
import {
  createActivitySchema,
  createMilestoneSchema,
  createSeasonFromSelectionSchema,
  createSeasonSchema,
  detourSchema,
  markWaitingSchema,
  moveMilestoneSchema,
  plotTwistSchema,
  recordOutcomeSchema,
  saveSceneSchema,
  saveWeeklyReviewSchema,
  seasonStatusSchema,
  updateActivitySchema,
  updateMilestoneSchema,
  updateSeasonSchema,
  uuidSchema,
} from "@/lib/validation/seasons";
import type { SeasonStatus } from "@/features/seasons/types";
import {
  createActivity,
  createMilestone,
  createSeasonFromScratch,
  createSeasonFromSelection,
  deleteActivity,
  deleteMilestone,
  deleteSeason,
  moveActivity,
  moveMilestone,
  setActivityStatus,
  setMilestoneStatus,
  setSeasonStatus,
  updateActivity,
  updateMilestone,
  updateSeasonDetails,
} from "@/server/seasons/service";
import { detourActivity, markWaiting, recordOutcome, resolveWaiting } from "@/server/seasons/outcomes";
import { recordPlotTwist } from "@/server/seasons/changes";
import { saveScene, saveWeeklyReview } from "@/server/seasons/reviews";
import { todayInTimeZone } from "@/lib/utils/dates";

/**
 * Season & Planning Engine server actions (Stage 07).
 *
 * Security posture (matching auth/onboarding/templates actions):
 *  - Identity is re-derived from the verified session on every call —
 *    the browser never supplies a user id.
 *  - Inputs are validated with the shared Zod schemas before any write;
 *    ownership of parent rows is verified in the services; RLS is the
 *    final boundary.
 *  - redirect() calls sit OUTSIDE try/catch so Next.js redirects are
 *    never swallowed.
 *  - Failures return honest copy; raw database errors stay in the log.
 */

const NOT_CONFIGURED: FormActionState = errorState(
  "Accounts are not configured yet",
  "This deployment doesn't have the account backend connected yet, so Seasons can't be saved. Please try again once it is configured."
);

function asString(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

function asStringArray(formData: FormData, key: string): string[] {
  return formData
    .getAll(key)
    .filter((entry): entry is string => typeof entry === "string");
}

async function requireSession(): Promise<{ userId: string; timezone: string | null } | null> {
  if (!isSupabaseConfigured()) return null;
  const user = await getSessionUser();
  if (!user) return null;
  const profile = await getProfile(user.id);
  return { userId: user.id, timezone: profile?.timezone ?? null };
}

function validationError(fieldErrors: Record<string, string>): FormActionState {
  const first = Object.values(fieldErrors)[0];
  return errorState(
    "Check your details",
    first ?? "Something in the form didn't look right — check it and try again.",
    { fieldErrors }
  );
}

/* ── Season creation (§10, §11) ─────────────────────────────────────── */

export async function createSeasonFromScratchAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  if (!session) return NOT_CONFIGURED;

  const milestones = asStringArray(formData, "milestones")
    .map((title) => title.trim())
    .filter((title) => title.length > 0);

  const parsed = createSeasonSchema.safeParse({
    title: asString(formData, "title"),
    description: asString(formData, "description"),
    outcome: asString(formData, "outcome"),
    category: asString(formData, "category") || "custom",
    customCategory: asString(formData, "customCategory"),
    startDate: asString(formData, "startDate"),
    targetDate: asString(formData, "targetDate"),
    submissionKey: asString(formData, "submissionKey"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return validationError(fieldErrors);
  }

  const result = await createSeasonFromScratch(session.userId, {
    ...parsed.data,
    milestones,
  });

  if (!result.ok) return errorState("Not created", result.error);

  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  if (result.data.deduped) {
    redirect(`/app/seasons/${result.data.seasonId}?welcome=duplicate`);
  }
  // Stage 08 §5: activation lands on Now Playing, where the new Season
  // is immediately in motion. `firstRun` (set by the guided first-run
  // builder) switches the welcome banner to its first-Season copy.
  const firstRun = asString(formData, "firstRun") === "1";
  redirect(`/app/now?welcome=${firstRun ? "first-season" : "new-season"}`);
}

export async function createSeasonFromSelectionAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  if (!session) return NOT_CONFIGURED;

  const milestoneTitles = asStringArray(formData, "milestones")
    .map((title) => title.trim())
    .filter((title) => title.length > 0)
    .slice(0, 24);
  const activityTitles = asStringArray(formData, "activityTitles").slice(0, 64);
  const activityMilestones = asStringArray(formData, "activityMilestones").slice(0, 64);

  const activities = activityTitles
    .map((title, index) => ({
      title: title.trim(),
      milestone: (activityMilestones[index] ?? "").trim(),
    }))
    .filter((activity) => activity.title.length > 0);

  const parsed = createSeasonFromSelectionSchema.safeParse({
    selectionId: asString(formData, "selectionId"),
    title: asString(formData, "title"),
    description: asString(formData, "description"),
    outcome: asString(formData, "outcome"),
    category: asString(formData, "category") || "custom",
    customCategory: asString(formData, "customCategory"),
    startDate: asString(formData, "startDate"),
    targetDate: asString(formData, "targetDate"),
    submissionKey: asString(formData, "submissionKey"),
    milestones: milestoneTitles,
    activities,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return validationError(fieldErrors);
  }

  const result = await createSeasonFromSelection(session.userId, parsed.data);
  if (!result.ok) return errorState("Not created", result.error);

  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  if (result.data.deduped) {
    redirect(`/app/seasons/${result.data.seasonId}?welcome=duplicate`);
  }
  // Stage 08 §5: activation lands on Now Playing with the Season live.
  redirect("/app/now?welcome=template-season");
}

/* ── Season editing & lifecycle (§14, §15) ──────────────────────────── */

export async function updateSeasonDetailsAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  if (!session) return NOT_CONFIGURED;

  const parsed = updateSeasonSchema.safeParse({
    seasonId: asString(formData, "seasonId"),
    title: asString(formData, "title"),
    description: asString(formData, "description"),
    outcome: asString(formData, "outcome"),
    category: asString(formData, "category") || "custom",
    customCategory: asString(formData, "customCategory"),
    startDate: asString(formData, "startDate"),
    targetDate: asString(formData, "targetDate"),
    reviewDate: asString(formData, "reviewDate"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return validationError(fieldErrors);
  }

  const result = await updateSeasonDetails(session.userId, parsed.data);
  if (!result.ok) return errorState("Not saved", result.error);

  revalidatePath(`/app/seasons/${parsed.data.seasonId}`);
  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  return successState("Season updated", "Your changes are saved. The plan is still yours to keep changing.");
}

export interface SimpleActionResult {
  ok: boolean;
  error?: string;
  /** Optional payload for specific flows (e.g. the Detour's new step). */
  newActivityId?: string;
}

export async function setSeasonStatusAction(
  seasonId: string,
  status: string
): Promise<SimpleActionResult> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Your session expired — sign in again and try that once more." };

  const parsedStatus = seasonStatusSchema.safeParse(status);
  if (!parsedStatus.success) return { ok: false, error: "That status doesn't exist." };

  const result = await setSeasonStatus(session.userId, seasonId, parsedStatus.data as SeasonStatus);
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath(`/app/seasons/${seasonId}`);
  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  return { ok: true };
}

export async function deleteSeasonAction(seasonId: string): Promise<SimpleActionResult> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Your session expired — sign in again and try that once more." };

  const parsedId = uuidSchema.safeParse(seasonId);
  if (!parsedId.success) return { ok: false, error: "That Season reference doesn't look right." };

  const result = await deleteSeason(session.userId, parsedId.data);
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  revalidatePath("/app/story");
  return { ok: true };
}

/* ── Milestones (§12) ───────────────────────────────────────────────── */

export async function createMilestoneAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  if (!session) return NOT_CONFIGURED;

  const parsed = createMilestoneSchema.safeParse({
    seasonId: asString(formData, "seasonId"),
    title: asString(formData, "title"),
    description: asString(formData, "description"),
    targetDate: asString(formData, "targetDate"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return validationError(fieldErrors);
  }

  const result = await createMilestone(
    session.userId,
    parsed.data.seasonId,
    parsed.data.title,
    parsed.data.description && parsed.data.description.length > 0 ? parsed.data.description : null,
    parsed.data.targetDate && parsed.data.targetDate.length > 0 ? parsed.data.targetDate : null
  );
  if (!result.ok) return errorState("Not added", result.error);

  revalidatePath(`/app/seasons/${parsed.data.seasonId}`);
  return successState("Milestone added", "Add another one, or keep it simple — milestones are optional.");
}

export async function updateMilestoneAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  if (!session) return NOT_CONFIGURED;

  const parsed = updateMilestoneSchema.safeParse({
    milestoneId: asString(formData, "milestoneId"),
    title: asString(formData, "title"),
    description: asString(formData, "description"),
    targetDate: asString(formData, "targetDate"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return validationError(fieldErrors);
  }

  const result = await updateMilestone(
    session.userId,
    parsed.data.milestoneId,
    parsed.data.title,
    parsed.data.description && parsed.data.description.length > 0 ? parsed.data.description : null,
    parsed.data.targetDate && parsed.data.targetDate.length > 0 ? parsed.data.targetDate : null
  );
  if (!result.ok) return errorState("Not saved", result.error);

  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  return successState("Milestone updated", "Your changes are saved.");
}

export async function deleteMilestoneAction(milestoneId: string): Promise<SimpleActionResult> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Your session expired — sign in again and try that once more." };

  const parsedId = uuidSchema.safeParse(milestoneId);
  if (!parsedId.success) return { ok: false, error: "That milestone reference doesn't look right." };

  const result = await deleteMilestone(session.userId, parsedId.data);
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  return { ok: true };
}

export async function setMilestoneStatusAction(
  milestoneId: string,
  status: string
): Promise<SimpleActionResult> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Your session expired — sign in again and try that once more." };

  if (status !== "active" && status !== "completed") {
    return { ok: false, error: "That milestone status doesn't exist." };
  }

  const result = await setMilestoneStatus(session.userId, milestoneId, status);
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  revalidatePath("/app/story");
  return { ok: true };
}

export async function moveMilestoneAction(milestoneId: string, direction: string): Promise<SimpleActionResult> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Your session expired — sign in again and try that once more." };

  const parsed = moveMilestoneSchema.safeParse({ milestoneId, direction });
  if (!parsed.success) return { ok: false, error: "That reorder request doesn't look right." };

  const result = await moveMilestone(session.userId, parsed.data.milestoneId, parsed.data.direction);
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath("/app/seasons");
  return { ok: true };
}

/* ── Activities (§13) ───────────────────────────────────────────────── */

export async function createActivityAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  if (!session) return NOT_CONFIGURED;

  const estimated = asString(formData, "estimatedMinutes");
  const parsed = createActivitySchema.safeParse({
    seasonId: asString(formData, "seasonId"),
    milestoneId: asString(formData, "milestoneId"),
    title: asString(formData, "title"),
    description: asString(formData, "description"),
    dueDate: asString(formData, "dueDate"),
    estimatedMinutes: estimated.length > 0 ? estimated : undefined,
    priority: asString(formData, "priority") || "normal",
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return validationError(fieldErrors);
  }

  const result = await createActivity(session.userId, {
    seasonId: parsed.data.seasonId,
    milestoneId: parsed.data.milestoneId && parsed.data.milestoneId.length > 0 ? parsed.data.milestoneId : null,
    title: parsed.data.title,
    description: parsed.data.description && parsed.data.description.length > 0 ? parsed.data.description : null,
    dueDate: parsed.data.dueDate && parsed.data.dueDate.length > 0 ? parsed.data.dueDate : null,
    estimatedMinutes:
      typeof parsed.data.estimatedMinutes === "number" ? parsed.data.estimatedMinutes : null,
    priority: parsed.data.priority,
  });
  if (!result.ok) return errorState("Not added", result.error);

  revalidatePath(`/app/seasons/${parsed.data.seasonId}`);
  revalidatePath("/app/now");
  return successState("Activity added", "Small and specific beats big and vague — you can always split it later.");
}

export async function updateActivityAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  if (!session) return NOT_CONFIGURED;

  const estimated = asString(formData, "estimatedMinutes");
  const parsed = updateActivitySchema.safeParse({
    activityId: asString(formData, "activityId"),
    milestoneId: asString(formData, "milestoneId"),
    title: asString(formData, "title"),
    description: asString(formData, "description"),
    dueDate: asString(formData, "dueDate"),
    estimatedMinutes: estimated.length > 0 ? estimated : undefined,
    priority: asString(formData, "priority") || "normal",
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return validationError(fieldErrors);
  }

  const result = await updateActivity(session.userId, {
    activityId: parsed.data.activityId,
    milestoneId: parsed.data.milestoneId && parsed.data.milestoneId.length > 0 ? parsed.data.milestoneId : null,
    title: parsed.data.title,
    description: parsed.data.description && parsed.data.description.length > 0 ? parsed.data.description : null,
    dueDate: parsed.data.dueDate && parsed.data.dueDate.length > 0 ? parsed.data.dueDate : null,
    estimatedMinutes:
      typeof parsed.data.estimatedMinutes === "number" ? parsed.data.estimatedMinutes : null,
    priority: parsed.data.priority,
  });
  if (!result.ok) return errorState("Not saved", result.error);

  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  return successState("Activity updated", "Your changes are saved.");
}

export async function deleteActivityAction(activityId: string): Promise<SimpleActionResult> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Your session expired — sign in again and try that once more." };

  const parsedId = uuidSchema.safeParse(activityId);
  if (!parsedId.success) return { ok: false, error: "That activity reference doesn't look right." };

  const result = await deleteActivity(session.userId, parsedId.data);
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  return { ok: true };
}

export async function setActivityStatusAction(
  activityId: string,
  status: string
): Promise<SimpleActionResult> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Your session expired — sign in again and try that once more." };

  if (status !== "todo" && status !== "paused" && status !== "cancelled") {
    return { ok: false, error: "That activity status doesn't exist." };
  }

  const result = await setActivityStatus(session.userId, activityId, status);
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  return { ok: true };
}

export async function moveActivityAction(activityId: string, direction: string): Promise<SimpleActionResult> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Your session expired — sign in again and try that once more." };

  if (direction !== "up" && direction !== "down") {
    return { ok: false, error: "That reorder request doesn't look right." };
  }

  const result = await moveActivity(session.userId, activityId, direction);
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath("/app/seasons");
  return { ok: true };
}

/* ── Outcomes, Detour, Waiting Room (§18, §20, §21) ─────────────────── */

export async function recordOutcomeAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  if (!session) return NOT_CONFIGURED;

  const parsed = recordOutcomeSchema.safeParse({
    activityId: asString(formData, "activityId"),
    outcome: asString(formData, "outcome"),
    note: asString(formData, "note"),
    achieved: asString(formData, "achieved"),
    remaining: asString(formData, "remaining"),
    newDueDate: asString(formData, "newDueDate"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return validationError(fieldErrors);
  }

  const result = await recordOutcome(session.userId, parsed.data, session.timezone);
  if (!result.ok) return errorState("Not recorded", result.error);

  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  revalidatePath("/app/story");
  return successState(
    "Recorded",
    parsed.data.outcome === "couldnt"
      ? "Kept honest. It's still open — reschedule it or take a smaller step whenever you're ready."
      : parsed.data.outcome === "partial"
        ? "Partial progress counts. The activity stays open with your notes attached."
        : "That's real progress — it's in your story now."
  );
}

export async function detourActivityAction(activityId: string, title: string, dueDate: string): Promise<SimpleActionResult> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Your session expired — sign in again and try that once more." };

  const parsed = detourSchema.safeParse({ activityId, title, dueDate });
  if (!parsed.success) {
    return { ok: false, error: parsed.error.issues[0]?.message ?? "Check the smaller step." };
  }

  const result = await detourActivity(session.userId, parsed.data);
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  return { ok: true, newActivityId: result.data };
}

export async function markWaitingAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  if (!session) return NOT_CONFIGURED;

  const parsed = markWaitingSchema.safeParse({
    activityId: asString(formData, "activityId"),
    reason: asString(formData, "reason"),
    involved: asString(formData, "involved"),
    expectedFollowUp: asString(formData, "expectedFollowUp"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return validationError(fieldErrors);
  }

  const result = await markWaiting(session.userId, parsed.data);
  if (!result.ok) return errorState("Not saved", result.error);

  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  return successState("Moved to the Waiting Room", "It won't count against you while it's out of your hands.");
}

export async function resolveWaitingAction(activityId: string): Promise<SimpleActionResult> {
  const session = await requireSession();
  if (!session) return { ok: false, error: "Your session expired — sign in again and try that once more." };

  const parsedId = uuidSchema.safeParse(activityId);
  if (!parsedId.success) return { ok: false, error: "That activity reference doesn't look right." };

  const result = await resolveWaiting(session.userId, parsedId.data);
  if (!result.ok) return { ok: false, error: result.error };

  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  return { ok: true };
}

/* ── Plot Twist (§19) ───────────────────────────────────────────────── */

export async function recordPlotTwistAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  if (!session) return NOT_CONFIGURED;

  let dispositions: Array<{ activityId: string; action: string }> = [];
  try {
    const raw = asString(formData, "dispositions");
    if (raw.length > 0) {
      const parsedRaw: unknown = JSON.parse(raw);
      if (Array.isArray(parsedRaw)) {
        dispositions = parsedRaw
          .filter(
            (item): item is { activityId: string; action: string } =>
              typeof item === "object" &&
              item !== null &&
              typeof (item as { activityId?: unknown }).activityId === "string" &&
              typeof (item as { action?: unknown }).action === "string"
          )
          .slice(0, 200);
      }
    }
  } catch {
    return errorState("Check the adjustments", "The adjustment list didn't come through correctly.");
  }

  const parsed = plotTwistSchema.safeParse({
    seasonId: asString(formData, "seasonId"),
    summary: asString(formData, "summary"),
    dispositions,
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return validationError(fieldErrors);
  }

  const result = await recordPlotTwist(session.userId, parsed.data);
  if (!result.ok) return errorState("Not recorded", result.error);

  revalidatePath(`/app/seasons/${parsed.data.seasonId}`);
  revalidatePath("/app/seasons");
  revalidatePath("/app/now");
  revalidatePath("/app/story");
  return successState("Plan revised", "Your plan now reflects what changed — the story of this Season keeps everything that happened before.");
}

/* ── Scenes & Episodes (§17, §22) ───────────────────────────────────── */

export async function saveSceneAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  if (!session) return NOT_CONFIGURED;

  const parsed = saveSceneSchema.safeParse({
    focus: asString(formData, "focus"),
    reflection: asString(formData, "reflection"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return validationError(fieldErrors);
  }

  const result = await saveScene(session.userId, parsed.data, session.timezone);
  if (!result.ok) return errorState("Not saved", result.error);

  revalidatePath("/app/now");
  return successState("Scene saved", "Today is on the record — however much or little happened.");
}

export async function saveWeeklyReviewAction(
  _state: FormActionState,
  formData: FormData
): Promise<FormActionState> {
  const session = await requireSession();
  if (!session) return NOT_CONFIGURED;

  const parsed = saveWeeklyReviewSchema.safeParse({
    weekStart: asString(formData, "weekStart"),
    learned: asString(formData, "learned"),
    focusNext: asString(formData, "focusNext"),
  });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const issue of parsed.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !fieldErrors[key]) fieldErrors[key] = issue.message;
    }
    return validationError(fieldErrors);
  }

  const result = await saveWeeklyReview(session.userId, parsed.data, session.timezone);
  if (!result.ok) return errorState("Not saved", result.error);

  revalidatePath("/app/episode");
  revalidatePath("/app/story");
  revalidatePath("/app/now");
  return successState("Episode saved", "This week's review is part of your story now.");
}

/* ── Server-side date helpers for pages ─────────────────────────────── */

/** Today in the caller's profile timezone (for pages' "today" labels). */
export async function getTodayForSession(): Promise<string> {
  const session = await requireSession();
  return todayInTimeZone(session?.timezone);
}
