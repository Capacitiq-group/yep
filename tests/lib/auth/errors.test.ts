import { describe, expect, it } from "vitest";

import { authErrorCopy, authFailureCopy } from "@/lib/auth/errors";

/**
 * Error-copy mapping: user-facing text stays generic and actionable;
 * vendor details never leak through these helpers.
 */
describe("authErrorCopy", () => {
  it("maps known codes to actionable copy", () => {
    const invalid = authErrorCopy("invalid_credentials");
    expect(invalid.title).toBeTruthy();
    expect(invalid.message).toContain("email");
    // The generic credentials message must not hint at which part failed.
    expect(invalid.message).toMatch(/don't match/i);

    const unconfirmed = authErrorCopy("email_not_confirmed");
    expect(unconfirmed.suggestVerification).toBe(true);
  });

  it("returns rate-limit copy with a recovery hint", () => {
    const rate = authErrorCopy("over_email_send_rate_limit");
    expect(rate.message).toMatch(/wait/i);
  });

  it("falls back to generic copy for unknown codes", () => {
    const unknown = authErrorCopy("some_new_vendor_code_12345");
    expect(unknown.title).toBe("Something went wrong");
    expect(unknown.message).not.toContain("some_new_vendor_code_12345");
  });

  it("handles nullish input", () => {
    expect(authErrorCopy(null).title).toBeTruthy();
    expect(authErrorCopy(undefined).message).toBeTruthy();
  });
});

describe("authFailureCopy", () => {
  it("maps network-shaped errors to retryable copy", () => {
    const network = authFailureCopy(new TypeError("fetch failed"));
    expect(network.retryable).toBe(true);
    expect(network.title).toMatch(/reach/i);
  });

  it("maps errors carrying a code through the code table", () => {
    const error = Object.assign(new Error("Email not confirmed"), {
      code: "email_not_confirmed",
    });
    expect(authFailureCopy(error).suggestVerification).toBe(true);
  });

  it("never includes raw error text in the message", () => {
    const mystery = new Error("password hash mismatch for user 42 at db-7");
    const copy = authFailureCopy(mystery);
    expect(copy.message).not.toContain("db-7");
    expect(copy.message).not.toContain("42");
  });

  it("covers non-Error throwables", () => {
    expect(authFailureCopy("total chaos").title).toBeTruthy();
    expect(authFailureCopy({ unexpected: true }).message).toBeTruthy();
  });
});
