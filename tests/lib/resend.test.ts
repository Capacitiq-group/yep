import { afterEach, describe, expect, it, vi } from "vitest";

import { isResendConfigured, sendEmail } from "@/lib/email/resend";
import { EnvVarMissingError, IntegrationError } from "@/lib/errors";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("isResendConfigured", () => {
  it("reflects the presence of RESEND_API_KEY", () => {
    vi.stubEnv("RESEND_API_KEY", "");
    expect(isResendConfigured()).toBe(false);
    vi.stubEnv("RESEND_API_KEY", "re_test");
    expect(isResendConfigured()).toBe(true);
  });
});

describe("sendEmail", () => {
  it("throws EnvVarMissingError when the API key is absent", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("EMAIL_FROM", "hello@yep.app");
    vi.stubGlobal("fetch", vi.fn());

    await expect(
      sendEmail({ to: "user@example.com", subject: "Hi", text: "Hello" })
    ).rejects.toThrowError(EnvVarMissingError);
  });

  it("throws EnvVarMissingError when neither from nor EMAIL_FROM exists", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubGlobal("fetch", vi.fn());

    await expect(
      sendEmail({ to: "user@example.com", subject: "Hi", text: "Hello" })
    ).rejects.toThrowError(EnvVarMissingError);
  });

  it("rejects emails without html or text body before calling the API", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "hello@yep.app");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      sendEmail({ to: "user@example.com", subject: "Hi" })
    ).rejects.toThrowError(/at least one/i);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends to the Resend API and returns the message id", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "hello@yep.app");
    const fetchMock = vi.fn(async () =>
      new Response(JSON.stringify({ id: "email-123" }), { status: 200 })
    );
    vi.stubGlobal("fetch", fetchMock);

    const result = await sendEmail({
      to: ["a@example.com", "b@example.com"],
      subject: "Weekly episode review",
      text: "Your week, reviewed.",
    });

    expect(result.id).toBe("email-123");

    const [url, init] = fetchMock.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    const headers = init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer re_test");
    const body = JSON.parse(String(init.body)) as {
      from: string;
      to: string[];
      subject: string;
      text?: string;
    };
    expect(body.from).toBe("hello@yep.app");
    expect(body.to).toEqual(["a@example.com", "b@example.com"]);
    expect(body.subject).toBe("Weekly episode review");
    expect(body.text).toBe("Your week, reviewed.");
  });

  it("raises IntegrationError on non-2xx responses", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test");
    vi.stubEnv("EMAIL_FROM", "hello@yep.app");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () =>
        new Response(
          JSON.stringify({ message: "The from address is not verified" }),
          { status: 422 }
        )
      )
    );

    const error = await sendEmail({
      to: "user@example.com",
      subject: "Hi",
      text: "Hello",
    }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(IntegrationError);
    expect((error as IntegrationError).status).toBe(422);
  });
});
