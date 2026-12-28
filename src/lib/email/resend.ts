import "server-only";

import { envVars, getEnv, requireEnv } from "@/lib/env";
import { EnvVarMissingError, IntegrationError } from "@/lib/errors";

/**
 * Resend email boundary — the ONLY place that sends email. Runs
 * exclusively server-side; the API key never reaches the browser.
 *
 * The `from` address must belong to a domain verified in the Resend
 * dashboard before production sends will succeed.
 */

const SEND_ENDPOINT = "https://api.resend.com/emails";
const REQUEST_TIMEOUT_MS = 15_000;

export interface OutgoingEmail {
  to: string | readonly string[];
  subject: string;
  /** At least one of `html` / `text` is required. */
  html?: string;
  text?: string;
  replyTo?: string;
  /** Overrides EMAIL_FROM for special senders (e.g. support@). */
  from?: string;
}

interface SendPayload {
  id?: string;
  message?: string;
}

export function isResendConfigured(): boolean {
  return Boolean(process.env.RESEND_API_KEY?.trim());
}

export async function sendEmail(email: OutgoingEmail): Promise<{ id: string }> {
  const apiKey = requireEnv(envVars.resendApiKey, "Resend");
  const from = email.from ?? getEnv(envVars.emailFrom);

  if (!from) {
    throw new EnvVarMissingError("Resend (sender address)", [
      envVars.emailFrom,
    ]);
  }
  if (!email.html && !email.text) {
    throw new Error("sendEmail requires at least one of `html` or `text`.");
  }

  let response: Response;
  try {
    response = await fetch(SEND_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: Array.isArray(email.to) ? [...email.to] : [email.to],
        subject: email.subject,
        ...(email.html ? { html: email.html } : {}),
        ...(email.text ? { text: email.text } : {}),
        ...(email.replyTo ? { reply_to: email.replyTo } : {}),
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    throw new IntegrationError(
      "Resend",
      error instanceof Error ? error.message : "network failure"
    );
  }

  const payload = (await response.json().catch(() => null)) as
    | SendPayload
    | null;

  if (!response.ok) {
    throw new IntegrationError(
      "Resend",
      payload?.message ?? `unexpected response (${response.status})`,
      response.status
    );
  }

  return { id: payload?.id ?? "" };
}
