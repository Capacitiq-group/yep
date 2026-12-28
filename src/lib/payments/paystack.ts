import "server-only";

import { createHmac, timingSafeEqual } from "node:crypto";

import { envVars, getEnv, requireEnv } from "@/lib/env";
import { IntegrationError } from "@/lib/errors";

/**
 * Paystack payments boundary — the ONLY place that talks to Paystack.
 * Runs exclusively server-side; the secret key never reaches the
 * browser. Checkout initialization returns a hosted authorization URL;
 * webhooks must be verified with `verifyWebhookSignature` against the
 * RAW request body before any payload is trusted.
 *
 * Amounts are always passed in the currency's subunit (kobo/cents) as
 * integers to avoid floating-point money bugs.
 */

const BASE_URL = "https://api.paystack.co";
const REQUEST_TIMEOUT_MS = 15_000;

/**
 * Defaults to ZAR (South Africa) pending product-owner confirmation of
 * the launch market; override with PAYSTACK_CURRENCY.
 */
const DEFAULT_CURRENCY = "ZAR";

export interface InitializeTransactionInput {
  /** Customer email — Paystack requires it. */
  email: string;
  /** Amount in the currency's subunit (kobo/cents), integer >= 1. */
  amountSubunit: number;
  currency?: string;
  reference?: string;
  /** URL Paystack redirects to after checkout. */
  callbackUrl?: string;
  metadata?: Record<string, unknown>;
}

export interface InitializedTransaction {
  authorizationUrl: string;
  accessCode: string;
  reference: string;
}

export interface VerifiedTransaction {
  status: string;
  reference: string;
  amountSubunit: number;
  currency: string;
  customerEmail?: string;
  paidAt?: string;
}

interface PaystackEnvelope<T> {
  status: boolean;
  message: string;
  data: T;
}

interface InitData {
  authorization_url?: string;
  access_code?: string;
  reference?: string;
}

interface VerifyData {
  status?: string;
  reference?: string;
  amount?: number;
  currency?: string;
  customer?: { email?: string };
  paid_at?: string;
}

export function isPaystackConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY?.trim());
}

async function paystackRequest<T>(
  path: string,
  init?: RequestInit
): Promise<T> {
  const secretKey = requireEnv(envVars.paystackSecretKey, "Paystack");

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${secretKey}`,
        "Content-Type": "application/json",
        ...init?.headers,
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    throw new IntegrationError(
      "Paystack",
      error instanceof Error ? error.message : "network failure"
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | PaystackEnvelope<T>
    | null;

  if (!response.ok || !payload?.status) {
    throw new IntegrationError(
      "Paystack",
      payload?.message ?? `unexpected response (${response.status})`,
      response.status
    );
  }

  return payload.data;
}

export async function initializeTransaction(
  input: InitializeTransactionInput
): Promise<InitializedTransaction> {
  if (!Number.isInteger(input.amountSubunit) || input.amountSubunit < 1) {
    throw new Error(
      "Paystack: amountSubunit must be a positive integer in the currency's subunit."
    );
  }

  const data = await paystackRequest<InitData>("/transaction/initialize", {
    method: "POST",
    body: JSON.stringify({
      email: input.email,
      amount: input.amountSubunit,
      currency: input.currency ?? getEnv(envVars.paystackCurrency) ?? DEFAULT_CURRENCY,
      ...(input.reference ? { reference: input.reference } : {}),
      ...(input.callbackUrl ? { callback_url: input.callbackUrl } : {}),
      ...(input.metadata ? { metadata: input.metadata } : {}),
    }),
  });

  return {
    authorizationUrl: data.authorization_url ?? "",
    accessCode: data.access_code ?? "",
    reference: data.reference ?? input.reference ?? "",
  };
}

export async function verifyTransaction(
  reference: string
): Promise<VerifiedTransaction> {
  const data = await paystackRequest<VerifyData>(
    `/transaction/verify/${encodeURIComponent(reference)}`
  );

  return {
    status: data.status ?? "unknown",
    reference: data.reference ?? reference,
    amountSubunit: data.amount ?? 0,
    currency: data.currency ?? "",
    customerEmail: data.customer?.email,
    paidAt: data.paid_at,
  };
}

/**
 * Verify a webhook request's `x-paystack-signature` header (HMAC SHA512
 * of the raw body with the secret key). Constant-time comparison.
 * Callers MUST pass the raw, unparsed body string.
 */
export function verifyWebhookSignature(
  rawBody: string,
  signature: string | null | undefined
): boolean {
  const secretKey = getEnv(envVars.paystackSecretKey);
  if (!secretKey || !signature) return false;

  const expected = createHmac("sha512", secretKey)
    .update(rawBody, "utf8")
    .digest("hex");

  const expectedBuffer = Buffer.from(expected, "utf8");
  const signatureBuffer = Buffer.from(signature, "utf8");
  return (
    expectedBuffer.length === signatureBuffer.length &&
    timingSafeEqual(expectedBuffer, signatureBuffer)
  );
}
