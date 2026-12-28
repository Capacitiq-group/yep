import "server-only";

import { envVars, requireEnv } from "@/lib/env";
import { IntegrationError } from "@/lib/errors";

/**
 * DeepSeek API boundary — the ONLY place in the codebase that talks to
 * DeepSeek. Runs exclusively server-side; the API key never reaches the
 * browser.
 *
 * Product rules wired into this boundary:
 * - AI credits are consumed only by real DeepSeek API operations. Every
 *   successful call returns the token `usage`, which the AI-credit
 *   module (later stage) uses for metering. Template browsing and
 *   manual plan editing never route through this module.
 * - Manual functionality must stay available when credits run out, so
 *   callers must treat DeepSeek as an enhancement, never a dependency
 *   for core flows.
 */

const CHAT_COMPLETIONS_ENDPOINT = "https://api.deepseek.com/chat/completions";
const DEFAULT_MODEL = "deepseek-chat";
const REQUEST_TIMEOUT_MS = 60_000;

export type DeepSeekRole = "system" | "user" | "assistant";

export interface DeepSeekMessage {
  role: DeepSeekRole;
  content: string;
}

export interface DeepSeekChatOptions {
  messages: DeepSeekMessage[];
  /** Defaults to `deepseek-chat`. */
  model?: string;
  temperature?: number;
  maxTokens?: number;
  /** Ask the model to emit valid JSON (`{ type: "json_object" }`). */
  responseFormat?: { type: "json_object" };
}

export interface DeepSeekUsage {
  promptTokens: number;
  completionTokens: number;
  totalTokens: number;
}

export interface DeepSeekChatResult {
  content: string;
  model: string;
  finishReason: string | null;
  /** Token accounting for AI-credit metering. */
  usage: DeepSeekUsage;
}

interface CompletionPayload {
  model?: string;
  choices?: Array<{
    message?: { content?: string };
    finish_reason?: string | null;
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
  error?: { message?: string };
}

export function isDeepSeekConfigured(): boolean {
  return Boolean(process.env.DEEPSEEK_API_KEY?.trim());
}

/** Single DeepSeek chat completion. One call = one metered AI operation. */
export async function deepSeekChat(
  options: DeepSeekChatOptions
): Promise<DeepSeekChatResult> {
  if (!options.messages || options.messages.length === 0) {
    throw new Error("deepSeekChat requires at least one message.");
  }

  const apiKey = requireEnv(envVars.deepseekApiKey, "DeepSeek");

  let response: Response;
  try {
    response = await fetch(CHAT_COMPLETIONS_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: options.model ?? DEFAULT_MODEL,
        messages: options.messages,
        ...(options.temperature !== undefined
          ? { temperature: options.temperature }
          : {}),
        ...(options.maxTokens !== undefined
          ? { max_tokens: options.maxTokens }
          : {}),
        ...(options.responseFormat
          ? { response_format: options.responseFormat }
          : {}),
      }),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      cache: "no-store",
    });
  } catch (error) {
    throw new IntegrationError(
      "DeepSeek",
      error instanceof Error ? error.message : "network failure"
    );
  }

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as
      | CompletionPayload
      | null;
    throw new IntegrationError(
      "DeepSeek",
      payload?.error?.message ?? `unexpected response (${response.status})`,
      response.status
    );
  }

  const payload = (await response.json()) as CompletionPayload;

  return {
    content: payload.choices?.[0]?.message?.content ?? "",
    model: payload.model ?? options.model ?? DEFAULT_MODEL,
    finishReason: payload.choices?.[0]?.finish_reason ?? null,
    usage: {
      promptTokens: payload.usage?.prompt_tokens ?? 0,
      completionTokens: payload.usage?.completion_tokens ?? 0,
      totalTokens: payload.usage?.total_tokens ?? 0,
    },
  };
}
