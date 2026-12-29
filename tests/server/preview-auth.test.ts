import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Preview authentication behaviour (Stage 07, Part A):
 *  - registration in preview mode creates a REAL confirmed Supabase
 *    Auth user through the server-side admin client and signs in via
 *    the ordinary anon client;
 *  - the six-digit preview verification accepts any six digits ONLY
 *    when preview mode is enabled, with a session, and a well-formed
 *    code — otherwise it refuses;
 *  - the owner bootstrap endpoint is 404-invisible when disabled,
 *    secret-gated when enabled, and never signs anyone in;
 *  - production defaults (no env vars) reject every preview path.
 */

const mocks = vi.hoisted(() => ({
  client: null as Record<string, unknown> | null,
  sessionUser: null as { id: string; email: string; emailConfirmed: boolean; displayNameFallback: string } | null,
  activityLog: [] as unknown[][],
  adminCalls: [] as Array<{ method: string; args: unknown }>,
  adminListUsersResult: null as { users: Array<{ id: string; email?: string }> } | null,
  adminListUsersError: null as { message: string } | null,
  adminCreateResult: null as { user: { id: string } } | null,
  adminCreateError: null as { code?: string; message: string } | null,
  adminUpdateError: null as { message: string } | null,
  redirectTargets: [] as string[],
}));

vi.mock("@/lib/supabase/server", () => ({
  createClient: async () => mocks.client,
}));

vi.mock("@/lib/supabase/admin", () => ({
  createAdminClient: () => ({
    auth: {
      admin: {
        createUser: async (args: unknown) => {
          mocks.adminCalls.push({ method: "createUser", args });
          return { data: mocks.adminCreateResult, error: mocks.adminCreateError };
        },
        listUsers: async () => {
          mocks.adminCalls.push({ method: "listUsers", args: null });
          return { data: mocks.adminListUsersResult, error: mocks.adminListUsersError };
        },
        updateUserById: async (id: string, args: unknown) => {
          mocks.adminCalls.push({ method: "updateUserById", args: { id, ...((args as object) ?? {}) } });
          return mocks.adminUpdateError ? { error: mocks.adminUpdateError } : { data: { user: { id } }, error: null };
        },
      },
    },
  }),
}));

vi.mock("@/server/auth/session", () => ({
  getSessionUser: async () => mocks.sessionUser,
  requireUser: async () => mocks.sessionUser,
}));

vi.mock("@/server/auth/activity", () => ({
  logUserActivity: async (...args: unknown[]) => {
    mocks.activityLog.push(args);
  },
}));

vi.mock("@/server/onboarding/service", () => ({
  getOnboardingResumePath: async () => "/onboarding",
}));

vi.mock("@/lib/supabase/config", () => ({
  isSupabaseConfigured: () => true,
}));

vi.mock("@/lib/site-url", () => ({
  getSiteUrl: async () => "https://preview.example.com",
}));

vi.mock("next/navigation", () => ({
  redirect: (target: string) => {
    mocks.redirectTargets.push(target);
    throw new Error(`NEXT_REDIRECT:${target}`);
  },
}));

import { registerAction } from "@/server/auth/actions";
import { verifyPreviewCodeAction } from "@/server/auth/preview-actions";
import { POST as bootstrapPost, GET as bootstrapGet } from "@/app/api/preview/bootstrap/route";
import { idleState } from "@/lib/auth/action-state";

function sessionUser() {
  return { id: "user-1", email: "owner@example.com", emailConfirmed: true, displayNameFallback: "Owner" };
}

function formData(entries: Record<string, string>): FormData {
  const form = new FormData();
  for (const [key, value] of Object.entries(entries)) form.append(key, value);
  return form;
}

function enablePreview() {
  vi.stubEnv("YEP_PREVIEW_ACCESS_ENABLED", "true");
  vi.stubEnv("YEP_PREVIEW_ACCESS_SECRET", "preview-secret-123");
}

beforeEach(() => {
  vi.unstubAllEnvs();
  delete process.env.YEP_PREVIEW_ACCESS_ENABLED;
  delete process.env.YEP_PREVIEW_ACCESS_SECRET;
  mocks.client = {
    from: () => {
      throw new Error("no client configured in this test");
    },
    auth: {
      signInWithPassword: async () => ({ data: { user: { id: "user-1" } }, error: null }),
      getUser: async () => ({ data: { user: { id: "user-1" } }, error: null }),
      signOut: async () => ({ error: null }),
    },
  };
  mocks.sessionUser = sessionUser();
  mocks.activityLog.length = 0;
  mocks.adminCalls.length = 0;
  mocks.adminListUsersResult = null;
  mocks.adminListUsersError = null;
  mocks.adminCreateResult = { user: { id: "new-user-1" } };
  mocks.adminCreateError = null;
  mocks.adminUpdateError = null;
  mocks.redirectTargets.length = 0;
});

afterEach(() => {
  vi.unstubAllEnvs();
});

/* ── Preview registration ───────────────────────────────────────────── */

describe("registerAction in preview mode", () => {
  it("creates a confirmed Supabase user via the admin client and redirects to preview verification", async () => {
    enablePreview();
    await expect(
      registerAction(
        idleState,
        formData({
          displayName: "Owner",
          email: "owner@example.com",
          password: "Sup3rSecret",
          confirmPassword: "Sup3rSecret",
          acceptTerms: "on",
        })
      )
    ).rejects.toThrow("NEXT_REDIRECT:/verify-email?preview=1");

    expect(mocks.redirectTargets[0]).toBe("/verify-email?preview=1");
    expect(mocks.adminCalls).toHaveLength(1);
    const call = mocks.adminCalls[0];
    expect(call.method).toBe("createUser");
    expect(call.args).toMatchObject({
      email: "owner@example.com",
      email_confirm: true,
      user_metadata: { display_name: "Owner" },
    });
    // The service-role key never appears anywhere in admin calls.
    expect(JSON.stringify(mocks.adminCalls)).not.toContain("SUPABASE_SERVICE_ROLE_KEY");
    // A genuine anon-client session was established (signInWithPassword)
    // and the login was recorded.
    expect(mocks.activityLog.some(([, event]) => event === "login")).toBe(true);
  });

  it("maps a duplicate email to the documented copy without redirecting", async () => {
    enablePreview();
    mocks.adminCreateError = { code: "email_exists", message: "already registered" };
    const result = await registerAction(
      idleState,
      formData({
        displayName: "Owner",
        email: "owner@example.com",
        password: "Sup3rSecret",
        confirmPassword: "Sup3rSecret",
        acceptTerms: "on",
      })
    );
    expect(result.status).toBe("error");
    expect(result.title).toMatch(/already/i);
    expect(mocks.redirectTargets).toHaveLength(0);
    expect(mocks.adminCalls).toHaveLength(1);
  });
});

/* ── Preview verification ───────────────────────────────────────────── */

describe("verifyPreviewCodeAction", () => {
  const validForm = () => formData({ code: "012345" });

  it("accepts any six digits and continues to onboarding in preview mode", async () => {
    enablePreview();
    await expect(verifyPreviewCodeAction(idleState, validForm())).rejects.toThrow(
      "NEXT_REDIRECT:/onboarding"
    );
    expect(
      mocks.activityLog.some(
        ([, event, meta]) => event === "email_verified" && (meta as Record<string, unknown>).via === "preview"
      )
    ).toBe(true);
  });

  it("refuses when preview mode is DISABLED — production bypass rejection", async () => {
    // No env vars at all: the production default.
    const result = await verifyPreviewCodeAction(idleState, validForm());
    expect(result.status).toBe("error");
    expect(mocks.redirectTargets).toHaveLength(0);
    expect(mocks.activityLog).toHaveLength(0);
  });

  it("refuses malformed input: five digits, letters, empties", async () => {
    enablePreview();
    for (const code of ["12345", "abcdef", "12 45", "1234567", ""]) {
      const result = await verifyPreviewCodeAction(idleState, formData({ code }));
      expect(result.status).toBe("error");
      expect(result.fieldErrors?.code).toBeTruthy();
    }
    expect(mocks.redirectTargets).toHaveLength(0);
  });

  it("refuses when there is no verified session", async () => {
    enablePreview();
    mocks.sessionUser = null;
    const result = await verifyPreviewCodeAction(idleState, validForm());
    expect(result.status).toBe("error");
    expect(mocks.redirectTargets).toHaveLength(0);
  });
});

/* ── Owner bootstrap endpoint ───────────────────────────────────────── */

function bootstrapRequest(body: unknown, secret?: string): Request {
  return new Request("https://preview.example.com/api/preview/bootstrap", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(secret ? { "x-yep-preview-secret": secret } : {}),
    },
    body: JSON.stringify(body),
  });
}

const validBody = {
  displayName: "The Owner",
  email: "owner@example.com",
  password: "Chosen1Password",
};

describe("POST /api/preview/bootstrap", () => {
  it("answers 404 like an unknown path when the mode is disabled (production)", async () => {
    const response = await bootstrapPost(bootstrapRequest(validBody, "preview-secret-123"));
    expect(response.status).toBe(404);
    expect(mocks.adminCalls).toHaveLength(0);
  });

  it("requires the secret: 401 with fixed copy when missing or wrong", async () => {
    enablePreview();
    const missing = await bootstrapPost(bootstrapRequest(validBody));
    expect(missing.status).toBe(401);
    const wrong = await bootstrapPost(bootstrapRequest(validBody, "nope"));
    expect(wrong.status).toBe(401);
    const body = await wrong.json();
    expect(body.error).toBe("invalid_secret");
    expect(mocks.adminCalls).toHaveLength(0);
  });

  it("creates the owner's genuine confirmed account with the secret", async () => {
    enablePreview();
    mocks.adminListUsersResult = { users: [] };
    const response = await bootstrapPost(bootstrapRequest(validBody, "preview-secret-123"));
    expect(response.status).toBe(201);
    const body = await response.json();
    expect(body.ok).toBe(true);
    expect(body.action).toBe("created");
    const createCall = mocks.adminCalls.find((call) => call.method === "createUser");
    expect(createCall?.args).toMatchObject({ email_confirm: true, email: validBody.email });
    // It NEVER signs the caller in — the owner logs in through /login.
    expect(mocks.activityLog).toHaveLength(0);
  });

  it("confirms an existing account and syncs credentials (recovery path)", async () => {
    enablePreview();
    mocks.adminListUsersResult = { users: [{ id: "existing-1", email: "owner@example.com" }] };
    const response = await bootstrapPost(bootstrapRequest(validBody, "preview-secret-123"));
    expect(response.status).toBe(200);
    const body = await response.json();
    expect(body.action).toBe("confirmed_existing");
    const updateCall = mocks.adminCalls.find((call) => call.method === "updateUserById");
    expect(updateCall?.args).toMatchObject({ id: "existing-1", email_confirm: true });
  });

  it("validates the body and refuses weak or malformed details", async () => {
    enablePreview();
    mocks.adminListUsersResult = { users: [] };
    const weak = await bootstrapPost(
      bootstrapRequest({ ...validBody, password: "short" }, "preview-secret-123")
    );
    expect(weak.status).toBe(400);
    const badEmail = await bootstrapPost(
      bootstrapRequest({ ...validBody, email: "not-an-email" }, "preview-secret-123")
    );
    expect(badEmail.status).toBe(400);
    const noBody = await bootstrapPost(
      new Request("https://preview.example.com/api/preview/bootstrap", {
        method: "POST",
        headers: { "content-type": "application/json", "x-yep-preview-secret": "preview-secret-123" },
        body: "not-json",
      })
    );
    expect(noBody.status).toBe(400);
    expect(mocks.adminCalls.some((call) => call.method === "createUser")).toBe(false);
  });

  it("never echoes the secret back in any response", async () => {
    enablePreview();
    mocks.adminListUsersResult = { users: [] };
    const response = await bootstrapPost(bootstrapRequest(validBody, "preview-secret-123"));
    expect(JSON.stringify(await response.json())).not.toContain("preview-secret-123");
    const denied = await bootstrapPost(bootstrapRequest(validBody, "preview-secret-123-wrong"));
    expect(JSON.stringify(await denied.json())).not.toContain("preview-secret-123");
  });

  it("only answers POST; other methods never leak the feature", async () => {
    enablePreview();
    const get = await bootstrapGet();
    expect(get.status).toBe(405);
  });
});
