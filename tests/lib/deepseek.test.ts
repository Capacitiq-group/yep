import { afterEach, describe, expect, it, vi } from "vitest";

import { deepSeekChat, isDeepSeekConfigured } from "@/lib/ai/deepseek";
import { EnvVarMissingError, IntegrationError } from "@/lib/errors";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

describe("isDeepSeekConfigured", () => {
  it("reflects the presence of DEEPSEEK_API_KEY", () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "");
    expect(isDeepSeekConfigured()).toBe(false);
    vi.stubEnv("DEEPSEEK_API_KEY", "sk-test");
    expect(isDeepSeekConfigured()).toBe(true);
  });
});

describe("deepSeekChat", () => {
  it("throws EnvVarMissingError (no fetch) when the API key is absent", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      deepSeekChat({ messages: [{ role: "user", content: "hi" }] })
    ).rejects.toThrowError(EnvVarMissingError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("rejects empty message lists before calling the API", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "sk-test");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(deepSeekChat({ messages: [] })).rejects.toThrowError(
      /at least one message/i
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps a successful completion, including token usage for credit metering", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "sk-test");
    const fetchMock = vi.fn(async () =>
      jsonResponse({
        model: "deepseek-chat",
        choices: [
          {
            message: { role: "assistant", content: "Here is your plan." },
            finish_reason: "stop",
          },
        ],
        usage: { prompt_tokens: 12, completion_tokens: 8, total_tokens: 20 },
      })
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await deepSeekChat({
      messages: [{ role: "user", content: "hi" }],
    });

    expect(result.content).toBe("Here is your plan.");
    expect(result.finishReason).toBe("stop");
    expect(result.usage).toEqual({
      promptTokens: 12,
      completionTokens: 8,
      totalTokens: 20,
    });

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.deepseek.com/chat/completions");
    expect(init.method).toBe("POST");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer sk-test");
    const body = JSON.parse(String(init.body)) as {
      model: string;
      messages: unknown[];
    };
    expect(body.model).toBe("deepseek-chat");
    expect(body.messages).toHaveLength(1);
  });

  it("raises IntegrationError with the vendor message and status on failure", async () => {
    vi.stubEnv("DEEPSEEK_API_KEY", "sk-test");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        jsonResponse({ error: { message: "Incorrect API key" } }, 401)
      )
    );

    const error = await deepSeekChat({
      messages: [{ role: "user", content: "hi" }],
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(IntegrationError);
    const integrationError = error as IntegrationError;
    expect(integrationError.status).toBe(401);
    expect(integrationError.message).toContain("Incorrect API key");
  });
});
