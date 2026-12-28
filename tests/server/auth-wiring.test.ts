import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * Server-side wiring tests that need no live Supabase: environment
 * gating and the configured/not-configured contract that every auth
 * action checks before touching the network.
 */

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Supabase configuration gate", () => {
  it("reports unconfigured with blank env values", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "");

    const { getSupabaseConfig, isSupabaseConfigured } = await import(
      "@/lib/supabase/config"
    );
    expect(getSupabaseConfig()).toBeUndefined();
    expect(isSupabaseConfigured()).toBe(false);
  });

  it("reports configured once URL and anon key exist", async () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_ANON_KEY", "anon-key");

    const { getSupabaseConfig, isSupabaseConfigured } = await import(
      "@/lib/supabase/config"
    );
    expect(getSupabaseConfig()).toEqual({
      url: "https://example.supabase.co",
      anonKey: "anon-key",
    });
    expect(isSupabaseConfigured()).toBe(true);
  });
});

describe("action state helpers", () => {
  it("success and error states carry the fields the UI reads", async () => {
    const { successState, errorState, errorStateFrom, notConfiguredState } =
      await import("@/lib/auth/action-state");

    const success = successState("Saved", "All good.");
    expect(success.status).toBe("success");
    expect(success.title).toBe("Saved");
    expect(success.message).toBe("All good.");
    expect(success.at).toBeGreaterThan(0);

    const failure = errorState("Nope", "Try again.", { fieldErrors: { email: "Required" } });
    expect(failure.status).toBe("error");
    expect(failure.fieldErrors?.email).toBe("Required");

    const derived = errorStateFrom(new TypeError("fetch failed"));
    expect(derived.status).toBe("error");

    const notConfigured = notConfiguredState();
    expect(notConfigured.status).toBe("error");
    expect(notConfigured.title).toMatch(/configured/i);
  });
});

describe("session helper contract (module shape)", () => {
  it("exposes getSessionUser and requireUser", async () => {
    const session = await import("@/server/auth/session");
    expect(typeof session.getSessionUser).toBe("function");
    expect(typeof session.requireUser).toBe("function");
  });
});

describe("activity logger contract", () => {
  it("accepts only whitelisted event types at the type level", async () => {
    // The runtime guard is the DB check constraint (verified by the
    // supabase test harness); here we pin the exported API shape.
    const activity = await import("@/server/auth/activity");
    expect(typeof activity.logUserActivity).toBe("function");
  });
});
