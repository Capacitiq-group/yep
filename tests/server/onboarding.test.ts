import { beforeEach, describe, expect, it, vi } from "vitest";

import type { OnboardingAnswers } from "@/lib/validation/onboarding";
import {
  completeOnboarding,
  getOnboardingStatus,
  onboardingAnswersToColumns,
  resumePathForStatus,
  saveOnboardingStep,
  validateStepAnswers,
  type OnboardingStatus,
} from "@/server/onboarding/service";

/**
 * Onboarding service tests. Supabase is mocked at the client boundary
 * (`@/lib/supabase/server`) so the service logic — step pointers,
 * column mapping, failure handling — runs against the REAL service
 * code with its REAL validation. Live database behaviour (RLS, RPC,
 * constraints) is asserted separately by the SQL harness in
 * `supabase/tests/run-local-tests.mjs` and, in this sandbox, emulated
 * end-to-end by the QA stub (see the stage report for the split).
 */

/* ── Minimal chainable Supabase stub ────────────────────────────────── */

type TableState = Record<string, Array<Record<string, unknown>>>;

interface ClientOptions {
  tables: TableState;
  /** Failure for the next upsert/rpc call, keyed by table or "rpc:name". */
  failures?: Record<string, string>;
}

function buildFakeClient({ tables, failures = {} }: ClientOptions) {
  return {
    async: true as const,
    from(table: string) {
      const rows = tables[table] ?? [];
      const fail = () => failures[table] ?? null;
      return {
        select() {
          return {
            eq() {
              return {
                async maybeSingle() {
                  if (fail()) {
                    return { data: null, error: { message: fail() } };
                  }
                  return { data: rows[0] ?? null, error: null };
                },
              };
            },
          };
        },
        async upsert(payload: Record<string, unknown>) {
          if (fail()) return { data: null, error: { message: fail() } };
          const key = String(payload.user_id);
          const existing = rows.findIndex(
            (row) => row.user_id === payload.user_id
          );
          // Merge-duplicates semantics, like PostgREST upserts: only
          // the provided columns change; the rest of the row survives.
          if (existing >= 0) {
            rows[existing] = { ...rows[existing], ...payload };
          } else {
            rows.push({ ...payload, user_id: key });
          }
          tables[table] = rows;
          return { data: null, error: null };
        },
      };
    },
    async rpc(name: string) {
      const fail = failures[`rpc:${name}`] ?? null;
      if (fail) return { data: null, error: { message: fail } };
      return { data: null, error: null };
    },
  };
}

const clientHolder: { current: ReturnType<typeof buildFakeClient> | null } = {
  current: null,
};

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => clientHolder.current,
}));

beforeEach(() => {
  clientHolder.current = buildFakeClient({ tables: {} });
});

/* ── Pure helpers ────────────────────────────────────────────────────── */

describe("resumePathForStatus", () => {
  it("sends completed users straight to the app home", () => {
    const status: OnboardingStatus = { completed: true, currentStep: 7 };
    expect(resumePathForStatus(status)).toBe("/app/now");
  });

  it("sends unfinished users to their saved step", () => {
    expect(resumePathForStatus({ completed: false, currentStep: 4 })).toBe(
      "/onboarding/step/4"
    );
    expect(resumePathForStatus({ completed: false, currentStep: 1 })).toBe(
      "/onboarding/step/1"
    );
  });

  it("clamps corrupt saved pointers into the valid range", () => {
    expect(resumePathForStatus({ completed: false, currentStep: 0 })).toBe(
      "/onboarding/step/1"
    );
    expect(resumePathForStatus({ completed: false, currentStep: 99 })).toBe(
      "/onboarding/step/8"
    );
  });
});

describe("onboardingAnswersToColumns", () => {
  it("emits only the columns present in the answers", () => {
    // Each step owns its own columns; a step-7 save must never touch
    // the columns saved by step 3.
    expect(onboardingAnswersToColumns({})).toEqual({});
    expect(onboardingAnswersToColumns({ startingPath: "template" })).toEqual({
      starting_path: "template",
    });
    expect(
      onboardingAnswersToColumns({ occupationStatus: null })
    ).toEqual({ occupation_status: null });
  });

  it("maps camelCase answers to snake_case columns", () => {
    const answers: OnboardingAnswers = {
      occupationStatus: "student",
      lifeCategories: ["money_finance"],
      joiningReasons: ["get_organised"],
      joiningNotes: "Exploring.",
      planningFrequency: "weekly",
      planningStyle: "simple",
      reminderPreference: "none",
      firstFocusTitle: "Run a 10k",
      firstFocusOutcome: null,
      startingPath: "template",
    };
    expect(onboardingAnswersToColumns(answers)).toEqual({
      occupation_status: "student",
      life_categories: ["money_finance"],
      joining_reasons: ["get_organised"],
      joining_notes: "Exploring.",
      planning_frequency: "weekly",
      planning_style: "simple",
      reminder_preference: "none",
      first_focus_title: "Run a 10k",
      first_focus_outcome: null,
      starting_path: "template",
    });
  });

  it("normalises absent array answers to empty arrays", () => {
    expect(onboardingAnswersToColumns({ lifeCategories: undefined })).toEqual({
      life_categories: [],
    });
  });
});

describe("validateStepAnswers", () => {
  it("validates step 2 occupation and ignores the name (handled separately)", () => {
    const result = validateStepAnswers(2, {
      preferredName: "Alex",
      occupationStatus: "self_employed",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.answers.occupationStatus).toBe("self_employed");
      expect(result.answers).not.toHaveProperty("preferredName");
    }
  });

  it("normalises a skipped occupation to null", () => {
    const result = validateStepAnswers(2, { preferredName: "" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.answers.occupationStatus).toBeNull();
  });

  it("keeps step 3 selections", () => {
    const result = validateStepAnswers(3, {
      lifeCategories: ["personal_development"],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.answers.lifeCategories).toEqual(["personal_development"]);
    }
  });

  it("stores step 4 reasons and normalises empty notes to null", () => {
    const result = validateStepAnswers(4, {
      joiningReasons: ["manage_money"],
      joiningNotes: "",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.answers.joiningReasons).toEqual(["manage_money"]);
      expect(result.answers.joiningNotes).toBeNull();
    }
  });

  it("validates step 5 preferences", () => {
    const result = validateStepAnswers(5, {
      planningFrequency: "flexible",
      planningStyle: "structured",
      reminderPreference: "important_only",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.answers.planningFrequency).toBe("flexible");
      expect(result.answers.planningStyle).toBe("structured");
      expect(result.answers.reminderPreference).toBe("important_only");
    }
  });

  it("stores the optional step 6 first-focus sketch (Stage 08)", () => {
    const result = validateStepAnswers(6, {
      firstFocusTitle: "  Run a 10k  ",
      firstFocusOutcome: "",
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.answers.firstFocusTitle).toBe("Run a 10k");
      expect(result.answers.firstFocusOutcome).toBeNull();
    }
    // Both answers skipped stays valid.
    const skipped = validateStepAnswers(6, { firstFocusTitle: "", firstFocusOutcome: "" });
    expect(skipped.ok).toBe(true);
    if (skipped.ok) {
      expect(skipped.answers.firstFocusTitle).toBeNull();
      expect(skipped.answers.firstFocusOutcome).toBeNull();
    }
    // Over-long answers are rejected.
    expect(
      validateStepAnswers(6, { firstFocusTitle: "x".repeat(161) }).ok
    ).toBe(false);
  });

  it("requires step 7 to choose a path", () => {
    expect(validateStepAnswers(7, {}).ok).toBe(false);
    expect(validateStepAnswers(7, { startingPath: "explore" }).ok).toBe(true);
  });

  it("steps 1 and 8 persist nothing", () => {
    for (const step of [1, 8]) {
      const result = validateStepAnswers(step, { anything: "goes" });
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.answers).toEqual({});
    }
  });

  it("rejects invalid payloads per step", () => {
    expect(validateStepAnswers(3, { lifeCategories: ["bogus"] }).ok).toBe(false);
    expect(validateStepAnswers(5, { planningFrequency: "hourly" }).ok).toBe(false);
    expect(validateStepAnswers(6, { firstFocusTitle: "x".repeat(999) }).ok).toBe(false);
    expect(validateStepAnswers(7, { startingPath: "bogus" }).ok).toBe(false);
  });
});

/* ── Service behaviour against the mocked client ────────────────────── */

describe("saveOnboardingStep (mocked Supabase)", () => {
  it("creates the row on first save and advances the pointer", async () => {
    const tables: TableState = { user_onboarding: [] };
    clientHolder.current = buildFakeClient({ tables });

    const result = await saveOnboardingStep("user-1", 3, {
      lifeCategories: ["money_finance"],
    });

    expect(result.ok).toBe(true);
    expect(tables.user_onboarding).toHaveLength(1);
    const row = tables.user_onboarding[0];
    expect(row.user_id).toBe("user-1");
    expect(row.current_step).toBe(4);
    expect(row.life_categories).toEqual(["money_finance"]);
  });

  it("overwrites its own row on repeated submission and caps the pointer", async () => {
    const tables: TableState = {
      user_onboarding: [
        {
          user_id: "user-1",
          current_step: 6,
          life_categories: ["money_finance"],
        },
      ],
    };
    clientHolder.current = buildFakeClient({ tables });

    const result = await saveOnboardingStep("user-1", 6, {
      startingPath: "template",
    });

    expect(result.ok).toBe(true);
    expect(tables.user_onboarding).toHaveLength(1);
    expect(tables.user_onboarding[0].current_step).toBe(7);
    expect(tables.user_onboarding[0].starting_path).toBe("template");
    expect(tables.user_onboarding[0].life_categories).toEqual([
      "money_finance",
    ]);
  });

  it("reports a database failure honestly without losing state", async () => {
    clientHolder.current = buildFakeClient({
      tables: {},
      failures: { user_onboarding: "connection reset" },
    });

    const result = await saveOnboardingStep("user-1", 2, {
      occupationStatus: "employed",
    });

    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("connection reset");
  });
});

describe("completeOnboarding (mocked Supabase)", () => {
  it("succeeds through the RPC", async () => {
    clientHolder.current = buildFakeClient({ tables: {} });
    const result = await completeOnboarding("user-1");
    expect(result.ok).toBe(true);
  });

  it("maps an RPC failure to an honest error", async () => {
    clientHolder.current = buildFakeClient({
      tables: {},
      failures: { "rpc:complete_user_onboarding": "function not found" },
    });
    const result = await completeOnboarding("user-1");
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe("function not found");
  });
});

describe("getOnboardingStatus (mocked Supabase)", () => {
  it("reads completion from the profile and clamps the saved step", async () => {
    const tables: TableState = {
      user_profiles: [{ onboarding_completed: true }],
      user_onboarding: [{ current_step: 5 }],
    };
    clientHolder.current = buildFakeClient({ tables });

    const status = await getOnboardingStatus("user-1");
    expect(status.completed).toBe(true);
    expect(status.currentStep).toBe(5);
  });

  it("defaults to step 1 for a user with no saved row", async () => {
    clientHolder.current = buildFakeClient({ tables: {} });
    const status = await getOnboardingStatus("user-1");
    expect(status.completed).toBe(false);
    expect(status.currentStep).toBe(1);
  });

  it("fails closed when the profile read errors", async () => {
    clientHolder.current = buildFakeClient({
      tables: {},
      failures: { user_profiles: "database unavailable" },
    });
    const status = await getOnboardingStatus("user-1");
    expect(status.completed).toBe(false);
  });
});
