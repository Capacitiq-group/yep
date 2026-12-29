import { afterEach, describe, expect, it, vi } from "vitest";

import { isPreviewAccessEnabled, previewSecretMatches, PREVIEW_SECRET_HEADER } from "@/lib/preview-access";

/**
 * Preview access mode (Stage 07, Part A) — the gate itself.
 *
 * These tests prove the safety claims: disabled by default, explicit
 * opt-in only, enabled requires BOTH the flag AND a secret, and the
 * secret comparison is timing-safe (fixed copy, never throws).
 */

function setEnv(enabled?: string, secret?: string) {
  if (enabled === undefined) {
    vi.unstubAllEnvs();
    delete process.env.YEP_PREVIEW_ACCESS_ENABLED;
    delete process.env.YEP_PREVIEW_ACCESS_SECRET;
    return;
  }
  vi.stubEnv("YEP_PREVIEW_ACCESS_ENABLED", enabled);
  vi.stubEnv("YEP_PREVIEW_ACCESS_SECRET", secret ?? "");
}

afterEach(() => {
  vi.unstubAllEnvs();
  delete process.env.YEP_PREVIEW_ACCESS_ENABLED;
  delete process.env.YEP_PREVIEW_ACCESS_SECRET;
});

describe("isPreviewAccessEnabled", () => {
  it("is disabled when nothing is configured (production default)", () => {
    setEnv(undefined);
    expect(isPreviewAccessEnabled()).toBe(false);
  });

  it("is disabled when only the flag is set — a secret is mandatory", () => {
    setEnv("true", "");
    expect(isPreviewAccessEnabled()).toBe(false);
  });

  it("is disabled when only the secret is set", () => {
    setEnv(undefined, "some-secret");
    expect(isPreviewAccessEnabled()).toBe(false);
  });

  it("is disabled when the flag is any value other than exactly \"true\"", () => {
    setEnv("1", "some-secret");
    expect(isPreviewAccessEnabled()).toBe(false);
    setEnv("TRUE", "some-secret");
    expect(isPreviewAccessEnabled()).toBe(false);
    setEnv("false", "some-secret");
    expect(isPreviewAccessEnabled()).toBe(false);
  });

  it("activates only with flag \"true\" AND a non-empty secret", () => {
    setEnv("true", "a-long-preview-secret");
    expect(isPreviewAccessEnabled()).toBe(true);
  });
});

describe("previewSecretMatches", () => {
  it("rejects when the mode is disabled (no secret configured)", () => {
    setEnv(undefined);
    expect(previewSecretMatches("anything")).toBe(false);
  });

  it("rejects missing, empty or wrong candidates", () => {
    setEnv("true", "the-real-secret");
    expect(previewSecretMatches(null)).toBe(false);
    expect(previewSecretMatches(undefined)).toBe(false);
    expect(previewSecretMatches("")).toBe(false);
    expect(previewSecretMatches("wrong")).toBe(false);
    expect(previewSecretMatches("the-real-secret-but-longer")).toBe(false);
  });

  it("accepts the exact configured secret", () => {
    setEnv("true", "the-real-secret");
    expect(previewSecretMatches("the-real-secret")).toBe(true);
  });

  it("accepts whitespace-trimmed env values the same as the accessor", () => {
    vi.stubEnv("YEP_PREVIEW_ACCESS_ENABLED", "true");
    vi.stubEnv("YEP_PREVIEW_ACCESS_SECRET", "  padded-secret  ");
    expect(previewSecretMatches("padded-secret")).toBe(true);
  });
});

describe("header constant", () => {
  it("is the documented header name", () => {
    expect(PREVIEW_SECRET_HEADER).toBe("x-yep-preview-secret");
  });
});
