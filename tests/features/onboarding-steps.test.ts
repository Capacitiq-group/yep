import { describe, expect, it } from "vitest";

import {
  joiningReasonOptions,
  lifeCategoryOptions,
  occupationStatusOptions,
  onboardingSteps,
  planningFrequencyOptions,
  planningStyleOptions,
  reminderPreferenceOptions,
  startingPathFollowUp,
  startingPathOptions,
} from "@/features/onboarding/steps";
import {
  joiningReasonValues,
  lifeCategoryValues,
  occupationStatusValues,
  planningFrequencyValues,
  planningStyleValues,
  reminderPreferenceValues,
  startingPathValues,
} from "@/lib/validation/onboarding";

/**
 * Onboarding wizard configuration — guards the contract between the
 * presentation copy and the closed value sets the server validates.
 * A label that drifts from a stored value would produce a choice the
 * database rejects (or a value the UI can never show).
 */
describe("onboarding step configuration", () => {
  it("defines exactly eight steps with unique sequential ids", () => {
    expect(onboardingSteps).toHaveLength(8);
    expect(onboardingSteps.map((step) => step.id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
  });

  it("keeps the Stage 08 first-focus step between the preference and starting-point steps", () => {
    expect(onboardingSteps[5]).toMatchObject({ id: 6, label: "First focus" });
    expect(onboardingSteps[6]).toMatchObject({ id: 7, label: "Starting point" });
    expect(onboardingSteps[7]).toMatchObject({ id: 8, label: "All set" });
  });

  it("gives every step a label, heading and lead", () => {
    for (const step of onboardingSteps) {
      expect(step.label.length).toBeGreaterThan(0);
      expect(step.heading.length).toBeGreaterThan(0);
      expect(step.lead.length).toBeGreaterThan(0);
    }
  });

  it("covers every occupation value with a human label", () => {
    expect(occupationStatusOptions.map((o) => o.value)).toEqual([
      ...occupationStatusValues,
    ]);
  });

  it("covers every life category with a label and explanation", () => {
    expect(lifeCategoryOptions.map((o) => o.value)).toEqual([
      ...lifeCategoryValues,
    ]);
    for (const option of lifeCategoryOptions) {
      expect(option.description.length).toBeGreaterThan(0);
    }
  });

  it("covers every joining reason with a human label", () => {
    expect(joiningReasonOptions.map((o) => o.value)).toEqual([
      ...joiningReasonValues,
    ]);
  });

  it("covers every planning frequency, style and reminder choice", () => {
    expect(planningFrequencyOptions.map((o) => o.value)).toEqual([
      ...planningFrequencyValues,
    ]);
    expect(planningStyleOptions.map((o) => o.value)).toEqual([
      ...planningStyleValues,
    ]);
    expect(reminderPreferenceOptions.map((o) => o.value)).toEqual([
      ...reminderPreferenceValues,
    ]);
  });

  it("covers every starting path and its completion follow-up", () => {
    expect(startingPathOptions.map((o) => o.value)).toEqual([
      ...startingPathValues,
    ]);
    for (const value of startingPathValues) {
      expect(startingPathFollowUp[value].length).toBeGreaterThan(0);
    }
  });

  it("keeps the wizard copy free of pressure and streak language", () => {
    const banned = [/streak/i, /don'?t fail/i, /no excuses/i, /hurry/i, /limited time/i];
    const copy: string[] = [
      ...onboardingSteps.flatMap((s) => [s.label, s.heading, s.lead]),
      ...lifeCategoryOptions.map((o) => `${o.label} ${o.description}`),
      ...joiningReasonOptions.map((o) => o.label),
      ...startingPathOptions.map((o) => `${o.label} ${o.description}`),
      ...Object.values(startingPathFollowUp),
    ];
    for (const text of copy) {
      for (const pattern of banned) {
        expect(pattern.test(text)).toBe(false);
      }
    }
  });

  it("describes the custom starting path as a real builder (Stage 08)", () => {
    const custom = startingPathOptions.find((o) => o.value === "custom");
    expect(custom?.description).toMatch(/first-focus sketch/);
    // The old Stage 05 placeholder copy must not return.
    expect(custom?.description).not.toMatch(/arrives in a later stage/);
  });
});
