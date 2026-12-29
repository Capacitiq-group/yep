import { describe, expect, it } from "vitest";

import {
  buildOwnSeasonUrl,
  resolveNowWelcomeParam,
  resolveOwnSeasonIntent,
} from "@/lib/first-run";

/**
 * Stage 08 first-run helpers: the Now Playing welcome kinds and the
 * own-mode creation intent (the idempotency anchor that keeps a
 * refresh/retry from duplicating a Season).
 */

const INTENT = "a1b2c3d4-e5f6-4a7b-8c9d-0e1f2a3b4c5d";

describe("resolveNowWelcomeParam", () => {
  it("accepts exactly the three banner kinds", () => {
    expect(resolveNowWelcomeParam("first-season")).toBe("first-season");
    expect(resolveNowWelcomeParam("new-season")).toBe("new-season");
    expect(resolveNowWelcomeParam("template-season")).toBe("template-season");
  });

  it("renders no banner for unknown, tampered or missing values", () => {
    expect(resolveNowWelcomeParam("first-season ")).toBeNull();
    expect(resolveNowWelcomeParam("duplicate")).toBeNull();
    expect(resolveNowWelcomeParam("")).toBeNull();
    expect(resolveNowWelcomeParam(undefined)).toBeNull();
    expect(resolveNowWelcomeParam(["first-season"])).toBeNull();
    expect(resolveNowWelcomeParam(42)).toBeNull();
  });
});

describe("resolveOwnSeasonIntent", () => {
  it("keeps a valid intent UUID so refreshes and retries reuse the key", () => {
    const result = resolveOwnSeasonIntent({ intent: INTENT });
    expect(result).toEqual({ intent: INTENT, firstRun: false });
  });

  it("rejects malformed intents so the page regenerates one", () => {
    expect(resolveOwnSeasonIntent({ intent: "not-a-uuid" }).intent).toBeNull();
    expect(resolveOwnSeasonIntent({ intent: "" }).intent).toBeNull();
    expect(resolveOwnSeasonIntent({ intent: ["x"] }).intent).toBeNull();
    expect(resolveOwnSeasonIntent({}).intent).toBeNull();
  });

  it("reads the guided first-run flag strictly as '1'", () => {
    expect(resolveOwnSeasonIntent({ first: "1" }).firstRun).toBe(true);
    expect(resolveOwnSeasonIntent({ first: "0" }).firstRun).toBe(false);
    expect(resolveOwnSeasonIntent({ first: "yes" }).firstRun).toBe(false);
    expect(resolveOwnSeasonIntent({}).firstRun).toBe(false);
  });

  it("carries the first-run flag through intent regeneration", () => {
    const result = resolveOwnSeasonIntent({ first: "1", intent: "broken" });
    expect(result.firstRun).toBe(true);
    expect(result.intent).toBeNull();
    expect(buildOwnSeasonUrl(INTENT, result.firstRun)).toBe(
      `/app/seasons/new/own?intent=${INTENT}&first=1`
    );
  });

  it("builds a clean intentful URL without the first-run flag", () => {
    expect(buildOwnSeasonUrl(INTENT, false)).toBe(`/app/seasons/new/own?intent=${INTENT}`);
  });
});
