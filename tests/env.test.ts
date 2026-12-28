import { afterEach, describe, expect, it, vi } from "vitest";

import { getEnv, requireEnv } from "@/lib/env";
import { EnvVarMissingError } from "@/lib/errors";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getEnv", () => {
  it("returns undefined for unset or blank variables", () => {
    vi.stubEnv("YEP_TEST_ABSENT", "");
    expect(getEnv("YEP_TEST_ABSENT")).toBeUndefined();
    delete process.env.YEP_TEST_ABSENT;
    expect(getEnv("YEP_TEST_ABSENT")).toBeUndefined();
  });

  it("trims surrounding whitespace", () => {
    vi.stubEnv("YEP_TEST_VALUE", "  hello  ");
    expect(getEnv("YEP_TEST_VALUE")).toBe("hello");
  });
});

describe("requireEnv", () => {
  it("returns the value when present", () => {
    vi.stubEnv("YEP_TEST_REQUIRED", "secret-value");
    expect(requireEnv("YEP_TEST_REQUIRED", "Test")).toBe("secret-value");
  });

  it("throws a descriptive EnvVarMissingError when absent", () => {
    vi.stubEnv("YEP_TEST_REQUIRED", "");
    try {
      requireEnv("YEP_TEST_REQUIRED", "Test integration");
      expect.unreachable("requireEnv should have thrown");
    } catch (error) {
      expect(error).toBeInstanceOf(EnvVarMissingError);
      const envError = error as EnvVarMissingError;
      expect(envError.missingVars).toEqual(["YEP_TEST_REQUIRED"]);
      expect(envError.integration).toBe("Test integration");
      expect(envError.message).toContain("YEP_TEST_REQUIRED");
    }
  });
});
