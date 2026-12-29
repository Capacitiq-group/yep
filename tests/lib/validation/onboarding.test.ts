import { describe, expect, it } from "vitest";

import {
  aboutYouSchema,
  clampOnboardingStep,
  completionDestinations,
  firstFocusSchema,
  focusAreasSchema,
  joiningReasonsSchema,
  onboardingLastStep,
  parseOnboardingStep,
  resolveCompletionDestination,
  startingPointSchema,
  workStyleSchema,
} from "@/lib/validation/onboarding";

/**
 * Onboarding validation — the same schemas run in the client steps and
 * the server action; these tests lock the closed value sets, the
 * "everything optional" behaviour and the step/destination helpers.
 */
describe("onboarding validation", () => {
  describe("aboutYouSchema (step 2)", () => {
    it("accepts an entirely skipped step", () => {
      const result = aboutYouSchema.safeParse({
        preferredName: "",
        occupationStatus: undefined,
      });
      expect(result.success).toBe(true);
    });

    it("accepts a valid name and occupation and trims the name", () => {
      const result = aboutYouSchema.safeParse({
        preferredName: "  Alex Mokoena  ",
        occupationStatus: "employed",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.preferredName).toBe("Alex Mokoena");
        expect(result.data.occupationStatus).toBe("employed");
      }
    });

    it("rejects an occupation outside the closed list", () => {
      expect(
        aboutYouSchema.safeParse({
          preferredName: "",
          occupationStatus: "astronaut",
        }).success
      ).toBe(false);
    });

    it("rejects names over 60 characters", () => {
      expect(
        aboutYouSchema.safeParse({ preferredName: "x".repeat(61) }).success
      ).toBe(false);
    });
  });

  describe("focusAreasSchema (step 3)", () => {
    it("accepts none selected", () => {
      expect(focusAreasSchema.safeParse({ lifeCategories: [] }).success).toBe(
        true
      );
    });

    it("accepts several selections", () => {
      const result = focusAreasSchema.safeParse({
        lifeCategories: ["money_finance", "wellbeing_relationships"],
      });
      expect(result.success).toBe(true);
    });

    it("rejects unknown categories", () => {
      expect(
        focusAreasSchema.safeParse({ lifeCategories: ["crypto_wins"] }).success
      ).toBe(false);
    });
  });

  describe("joiningReasonsSchema (step 4)", () => {
    it("accepts no reasons and no note", () => {
      expect(
        joiningReasonsSchema.safeParse({ joiningReasons: [], joiningNotes: "" })
          .success
      ).toBe(true);
    });

    it("trims the note and keeps it", () => {
      const result = joiningReasonsSchema.safeParse({
        joiningReasons: ["still_figuring_out"],
        joiningNotes: "  Just exploring.  ",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.joiningNotes).toBe("Just exploring.");
      }
    });

    it("rejects notes over 500 characters", () => {
      expect(
        joiningReasonsSchema.safeParse({
          joiningReasons: [],
          joiningNotes: "x".repeat(501),
        }).success
      ).toBe(false);
    });

    it("rejects unknown reasons", () => {
      expect(
        joiningReasonsSchema.safeParse({
          joiningReasons: ["become_famous"],
        }).success
      ).toBe(false);
    });
  });

  describe("workStyleSchema (step 5)", () => {
    it("accepts everything skipped", () => {
      expect(
        workStyleSchema.safeParse({
          planningFrequency: undefined,
          planningStyle: undefined,
          reminderPreference: undefined,
        }).success
      ).toBe(true);
    });

    it("accepts a full selection", () => {
      expect(
        workStyleSchema.safeParse({
          planningFrequency: "weekly",
          planningStyle: "structured",
          reminderPreference: "important_only",
        }).success
      ).toBe(true);
    });

    it("rejects invalid values in any group", () => {
      expect(
        workStyleSchema.safeParse({ planningFrequency: "hourly" }).success
      ).toBe(false);
      expect(
        workStyleSchema.safeParse({ planningStyle: "chaos" }).success
      ).toBe(false);
      expect(
        workStyleSchema.safeParse({ reminderPreference: "spam_me" }).success
      ).toBe(false);
    });
  });

  describe("firstFocusSchema (step 6, Stage 08)", () => {
    it("accepts an entirely skipped step", () => {
      expect(
        firstFocusSchema.safeParse({ firstFocusTitle: "", firstFocusOutcome: "" }).success
      ).toBe(true);
    });

    it("trims and keeps a real first-focus sketch", () => {
      const result = firstFocusSchema.safeParse({
        firstFocusTitle: "  Run a 10k  ",
        firstFocusOutcome: " Cross a finish line without walking. ",
      });
      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.firstFocusTitle).toBe("Run a 10k");
        expect(result.data.firstFocusOutcome).toBe("Cross a finish line without walking.");
      }
    });

    it("accepts the lengths a Season draft would accept (160 / 2000)", () => {
      expect(
        firstFocusSchema.safeParse({ firstFocusTitle: "x".repeat(160) }).success
      ).toBe(true);
      expect(
        firstFocusSchema.safeParse({ firstFocusOutcome: "x".repeat(2000) }).success
      ).toBe(true);
    });

    it("rejects over-long answers", () => {
      expect(firstFocusSchema.safeParse({ firstFocusTitle: "x".repeat(161) }).success).toBe(false);
      expect(firstFocusSchema.safeParse({ firstFocusOutcome: "x".repeat(2001) }).success).toBe(false);
    });
  });

  describe("startingPointSchema (step 7)", () => {
    it("accepts each of the three paths", () => {
      for (const startingPath of ["explore", "template", "custom"]) {
        expect(startingPointSchema.safeParse({ startingPath }).success).toBe(
          true
        );
      }
    });

    it("rejects a missing or invalid path", () => {
      expect(startingPointSchema.safeParse({}).success).toBe(false);
      expect(
        startingPointSchema.safeParse({ startingPath: "follow_a_guru" })
          .success
      ).toBe(false);
    });
  });

  describe("step helpers", () => {
    it("parses valid step strings", () => {
      expect(parseOnboardingStep("3")).toBe(3);
      expect(parseOnboardingStep("7")).toBe(7);
      expect(parseOnboardingStep("8")).toBe(8);
      expect(onboardingLastStep).toBe(8);
    });

    it("clamps out-of-range and invalid input into range", () => {
      expect(parseOnboardingStep("0")).toBe(1);
      expect(parseOnboardingStep("-4")).toBe(1);
      expect(parseOnboardingStep("99")).toBe(8);
      expect(parseOnboardingStep("abc")).toBe(1);
      expect(parseOnboardingStep(undefined)).toBe(1);
      expect(parseOnboardingStep(null)).toBe(1);
      // String step params are prefix-parsed, like other URL input.
      expect(parseOnboardingStep("4.5")).toBe(4);
      expect(parseOnboardingStep(4.5)).toBe(1); // non-integer numbers are invalid
    });

    it("clampOnboardingStep matches the same behaviour", () => {
      expect(clampOnboardingStep("5")).toBe(5);
      expect(clampOnboardingStep(0)).toBe(1);
      expect(clampOnboardingStep(50)).toBe(8);
    });
  });

  describe("completion destinations", () => {
    it("allowlists exactly the three real destinations", () => {
      expect([...completionDestinations]).toEqual([
        "/app/now",
        "/app/templates",
        "/app/seasons/new/own?first=1",
      ]);
    });

    it("passes the allowlisted destinations through", () => {
      expect(resolveCompletionDestination("/app/now")).toBe("/app/now");
      expect(resolveCompletionDestination("/app/templates")).toBe(
        "/app/templates"
      );
      expect(resolveCompletionDestination("/app/seasons/new/own?first=1")).toBe(
        "/app/seasons/new/own?first=1"
      );
    });

    it("falls back to the app home for anything else", () => {
      expect(resolveCompletionDestination("/app/seasons")).toBe("/app/now");
      expect(resolveCompletionDestination("https://evil.example")).toBe(
        "/app/now"
      );
      expect(resolveCompletionDestination("")).toBe("/app/now");
      expect(resolveCompletionDestination(undefined)).toBe("/app/now");
      expect(resolveCompletionDestination("x".repeat(80))).toBe("/app/now");
    });
  });
});
