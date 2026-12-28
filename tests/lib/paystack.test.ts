import { createHmac } from "node:crypto";

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  initializeTransaction,
  isPaystackConfigured,
  verifyTransaction,
  verifyWebhookSignature,
} from "@/lib/payments/paystack";
import { EnvVarMissingError, IntegrationError } from "@/lib/errors";

const TEST_SECRET = "sk_test_webhook_secret";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function sign(rawBody: string, secret = TEST_SECRET) {
  return createHmac("sha512", secret).update(rawBody, "utf8").digest("hex");
}

describe("isPaystackConfigured", () => {
  it("reflects the presence of PAYSTACK_SECRET_KEY", () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "");
    expect(isPaystackConfigured()).toBe(false);
    vi.stubEnv("PAYSTACK_SECRET_KEY", "sk_test");
    expect(isPaystackConfigured()).toBe(true);
  });
});

describe("verifyWebhookSignature", () => {
  const rawBody = JSON.stringify({ event: "charge.success", data: {} });

  it("accepts a valid HMAC-SHA512 signature", () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", TEST_SECRET);
    expect(verifyWebhookSignature(rawBody, sign(rawBody))).toBe(true);
  });

  it("rejects a tampered body", () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", TEST_SECRET);
    const tampered = rawBody.replace("charge.success", "charge.broken");
    expect(verifyWebhookSignature(tampered, sign(rawBody))).toBe(false);
  });

  it("rejects signatures produced with a different key", () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", TEST_SECRET);
    expect(verifyWebhookSignature(rawBody, sign(rawBody, "sk_other"))).toBe(
      false
    );
  });

  it("rejects missing signature or missing secret", () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", TEST_SECRET);
    expect(verifyWebhookSignature(rawBody, null)).toBe(false);
    expect(verifyWebhookSignature(rawBody, undefined)).toBe(false);
    vi.stubEnv("PAYSTACK_SECRET_KEY", "");
    expect(verifyWebhookSignature(rawBody, sign(rawBody))).toBe(false);
  });
});

describe("initializeTransaction", () => {
  it("throws EnvVarMissingError without the secret key", async () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "");
    vi.stubGlobal("fetch", vi.fn());

    await expect(
      initializeTransaction({ email: "u@example.com", amountSubunit: 50000 })
    ).rejects.toThrowError(EnvVarMissingError);
  });

  it("rejects non-integer or sub-1 amounts before calling the API", async () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "sk_test");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      initializeTransaction({ email: "u@example.com", amountSubunit: 0 })
    ).rejects.toThrowError(/positive integer/i);
    await expect(
      initializeTransaction({ email: "u@example.com", amountSubunit: 99.5 })
    ).rejects.toThrowError(/positive integer/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("initializes a transaction and defaults the currency to ZAR", async () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "sk_test");
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({
          status: true,
          message: "Authorization url created",
          data: {
            authorization_url: "https://checkout.paystack.com/abc123",
            access_code: "abc123",
            reference: "yep_ref_1",
          },
        }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await initializeTransaction({
      email: "user@example.com",
      amountSubunit: 25000,
      callbackUrl: "https://yep.app/billing/callback",
    });

    expect(result.authorizationUrl).toBe("https://checkout.paystack.com/abc123");
    expect(result.accessCode).toBe("abc123");
    expect(result.reference).toBe("yep_ref_1");

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.paystack.co/transaction/initialize");
    const body = JSON.parse(String(init.body)) as {
      amount: number;
      currency: string;
      callback_url?: string;
    };
    expect(body.amount).toBe(25000);
    expect(body.currency).toBe("ZAR");
    expect(body.callback_url).toBe("https://yep.app/billing/callback");
  });

  it("raises IntegrationError when Paystack reports a failure", async () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "sk_test");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({ status: false, message: "Invalid email" }),
          { status: 400 }
        )
      )
    );

    const error = await initializeTransaction({
      email: "not-an-email",
      amountSubunit: 100,
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(IntegrationError);
    expect((error as IntegrationError).status).toBe(400);
  });
});

describe("verifyTransaction", () => {
  it("maps the verification payload", async () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "sk_test");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({
            status: true,
            message: "Verification successful",
            data: {
              status: "success",
              reference: "yep_ref_1",
              amount: 25000,
              currency: "ZAR",
              customer: { email: "user@example.com" },
              paid_at: "2026-12-28T10:00:00.000Z",
            },
          }),
          { status: 200 }
        )
      )
    );

    const result = await verifyTransaction("yep_ref_1");

    expect(result.status).toBe("success");
    expect(result.reference).toBe("yep_ref_1");
    expect(result.amountSubunit).toBe(25000);
    expect(result.currency).toBe("ZAR");
    expect(result.customerEmail).toBe("user@example.com");
  });

  it("encodes the reference into the verify path", async () => {
    vi.stubEnv("PAYSTACK_SECRET_KEY", "sk_test");
    const fetchMock = vi.fn(async () =>
      new Response(
        JSON.stringify({ status: true, message: "ok", data: {} }),
        { status: 200 }
      )
    );
    vi.stubGlobal("fetch", fetchMock);

    await verifyTransaction("ref with/space");

    const [url] = fetchMock.mock.calls[0] as unknown as [string];
    expect(url).toBe(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(
        "ref with/space"
      )}`
    );
  });
});
