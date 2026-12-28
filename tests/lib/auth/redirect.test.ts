import { describe, expect, it } from "vitest";

import {
  buildLoginRedirectUrl,
  isSafeRedirectPath,
  parseSafeRedirect,
} from "@/lib/auth/redirect";

/**
 * Redirect-safety tests: the `next` parameter is attacker-controllable
 * and every consumer funnels through these helpers.
 */
describe("isSafeRedirectPath", () => {
  const safe = ["/app", "/app/settings", "/app/some/nested/path?tab=profile&x=1"];

  it.each(safe)("accepts internal path %s", (value) => {
    expect(isSafeRedirectPath(value)).toBe(true);
  });

  const unsafe = [
    "",
    "not-a-path",
    "https://evil.example.com",
    "//evil.example.com",
    "/\\evil.example.com",
    "/login",
    "/login?next=/app",
    "/register",
    "/forgot-password",
    "/reset-password",
    "/verify-email",
    "/auth/callback",
    "/auth/confirm?type=recovery",
    "/a/b://c",
    "/line\nbreak",
    "/null\u0000byte",
  ];

  it.each(unsafe)("rejects %s", (value) => {
    expect(isSafeRedirectPath(value)).toBe(false);
  });

  it("rejects non-strings and oversized values", () => {
    expect(isSafeRedirectPath(undefined)).toBe(false);
    expect(isSafeRedirectPath(null)).toBe(false);
    expect(isSafeRedirectPath(42)).toBe(false);
    expect(isSafeRedirectPath({ "": "/app" })).toBe(false);
    expect(isSafeRedirectPath(`/${"a".repeat(600)}`)).toBe(false);
  });
});

describe("parseSafeRedirect", () => {
  it("passes safe paths through unchanged", () => {
    expect(parseSafeRedirect("/app/now")).toBe("/app/now");
    expect(parseSafeRedirect("/app/settings")).toBe("/app/settings");
  });

  it("falls back to the application home for everything unsafe", () => {
    for (const bad of ["", "//evil.com", "/login", null, undefined, 123]) {
      expect(parseSafeRedirect(bad)).toBe("/app/now");
    }
  });

  it("honours a custom fallback", () => {
    expect(parseSafeRedirect("//evil.com", "/app/settings")).toBe("/app/settings");
  });
});

describe("buildLoginRedirectUrl", () => {
  it("encodes safe destinations as the next parameter", () => {
    expect(buildLoginRedirectUrl("/app/settings?view=profile")).toBe(
      `/login?next=${encodeURIComponent("/app/settings?view=profile")}`
    );
  });

  it("produces a plain /login for unsafe destinations", () => {
    expect(buildLoginRedirectUrl("//evil.example.com")).toBe("/login");
    expect(buildLoginRedirectUrl("/auth/confirm")).toBe("/login");
  });
});
