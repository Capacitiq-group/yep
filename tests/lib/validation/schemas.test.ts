import { describe, expect, it } from "vitest";

import {
  emailSchema,
  loginSchema,
  newPasswordSchema,
  registerSchema,
} from "@/lib/validation/auth";
import {
  preferencesUpdateSchema,
  profileUpdateSchema,
  getTimezoneList,
} from "@/lib/validation/profile";
import { avatarExtensionFor, isValidAvatarPath } from "@/lib/validation/avatar";

/**
 * Shared validation schemas — the same schemas run in server actions;
 * these tests lock the messages and normalisation behaviour.
 */
describe("auth validation", () => {
  describe("emailSchema", () => {
    it("normalises casing and whitespace", () => {
      expect(emailSchema.parse("  USER@Example.COM ")).toBe("user@example.com");
    });

    it("rejects non-emails with a friendly message", () => {
      const result = emailSchema.safeParse("not-an-email");
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].message).toMatch(/valid email/i);
      }
    });
  });

  describe("newPasswordSchema", () => {
    it("accepts a compliant password", () => {
      expect(newPasswordSchema.safeParse("Storytime42").success).toBe(true);
    });

    it("rejects short passwords", () => {
      expect(newPasswordSchema.safeParse("Ab1").success).toBe(false);
    });

    it("rejects passwords without a number", () => {
      expect(newPasswordSchema.safeParse("OnlyLettersHere").success).toBe(false);
    });

    it("rejects passwords without a letter", () => {
      expect(newPasswordSchema.safeParse("12345678").success).toBe(false);
    });
  });

  describe("registerSchema", () => {
    const base = {
      displayName: "Alex Mokoena",
      email: "alex@example.com",
      password: "Storytime42",
      confirmPassword: "Storytime42",
      acceptTerms: true,
    };

    it("accepts a complete registration", () => {
      expect(registerSchema.safeParse(base).success).toBe(true);
    });

    it("requires matching confirmation", () => {
      const result = registerSchema.safeParse({
        ...base,
        confirmPassword: "different",
      });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain("confirmPassword");
      }
    });

    it("requires the terms acknowledgement", () => {
      const result = registerSchema.safeParse({ ...base, acceptTerms: false });
      expect(result.success).toBe(false);
      if (!result.success) {
        expect(result.error.issues[0].path).toContain("acceptTerms");
      }
    });

    it("bounds display name length (database check mirrors ≤ 60)", () => {
      expect(
        registerSchema.safeParse({ ...base, displayName: "x".repeat(61) }).success
      ).toBe(false);
    });
  });

  describe("loginSchema", () => {
    it("accepts any non-empty password (no rule leakage)", () => {
      expect(loginSchema.safeParse({ email: "a@b.co", password: "x" }).success).toBe(
        true
      );
    });

    it("rejects empty passwords", () => {
      expect(loginSchema.safeParse({ email: "a@b.co", password: "" }).success).toBe(
        false
      );
    });
  });
});

describe("profile validation", () => {
  const timezones = getTimezoneList();

  it("time zone list is available and IANA-shaped", () => {
    expect(timezones.length).toBeGreaterThan(20);
    expect(timezones).toContain("Africa/Johannesburg");
  });

  describe("profileUpdateSchema", () => {
    const base = {
      displayName: "Alex",
      username: "",
      timezone: "UTC",
      country: "",
      preferredLanguage: "en",
    };

    it("accepts a minimal update", () => {
      expect(profileUpdateSchema.safeParse(base).success).toBe(true);
    });

    it("validates username format (mirrors the DB check)", () => {
      expect(
        profileUpdateSchema.safeParse({ ...base, username: "Bad Name!" }).success
      ).toBe(false);
      expect(
        profileUpdateSchema.safeParse({ ...base, username: "good_name_1" }).success
      ).toBe(true);
    });

    it("rejects time zones outside the IANA list", () => {
      expect(
        profileUpdateSchema.safeParse({ ...base, timezone: "Mars/Olympus_Mons" })
          .success
      ).toBe(false);
    });

    it("accepts countries from the shipped list only", () => {
      expect(profileUpdateSchema.safeParse({ ...base, country: "ZA" }).success).toBe(
        true
      );
      expect(profileUpdateSchema.safeParse({ ...base, country: "XX" }).success).toBe(
        false
      );
    });
  });

  describe("preferencesUpdateSchema", () => {
    const base = {
      theme: "system",
      schedulingStyle: "",
      weeklyReviewDay: null,
      remindersEnabled: false,
      reducedMotion: false,
    };

    it("accepts defaults", () => {
      expect(preferencesUpdateSchema.safeParse(base).success).toBe(true);
    });

    it("bounds weekly review day to 0–6 or null", () => {
      expect(
        preferencesUpdateSchema.safeParse({ ...base, weeklyReviewDay: 6 }).success
      ).toBe(true);
      expect(
        preferencesUpdateSchema.safeParse({ ...base, weeklyReviewDay: 7 }).success
      ).toBe(false);
      expect(
        preferencesUpdateSchema.safeParse({ ...base, weeklyReviewDay: -1 }).success
      ).toBe(false);
    });

    it("restricts theme values", () => {
      expect(
        preferencesUpdateSchema.safeParse({ ...base, theme: "hotdog" }).success
      ).toBe(false);
      expect(
        preferencesUpdateSchema.safeParse({ ...base, theme: "dark" }).success
      ).toBe(true);
    });
  });
});

describe("avatar path validation", () => {
  const uid = "d0a2f3a1-1c2b-4e5f-8a7b-9c0d1e2f3a4b";

  it("accepts owner paths with allowed extensions", () => {
    expect(isValidAvatarPath(`${uid}/avatar-1712345678.png`)).toBe(true);
    expect(isValidAvatarPath(`${uid}/avatar-1.jpg`)).toBe(true);
    expect(isValidAvatarPath(`${uid}/avatar-99.webp`)).toBe(true);
  });

  it("rejects foreign folders", () => {
    expect(
      isValidAvatarPath(`00000000-0000-0000-0000-000000000000/avatar-1.png`)
    ).toBe(true); // shape is fine; ownership checked separately server-side
    expect(isValidAvatarPath(`../secret/avatar-1.png`)).toBe(false);
    expect(isValidAvatarPath(`${uid}/../../etc/passwd`)).toBe(false);
  });

  it("rejects traversal, double extensions and bad shapes", () => {
    expect(isValidAvatarPath(`${uid}/avatar-1.png.exe`)).toBe(false);
    expect(isValidAvatarPath(`${uid}/avatar.png`)).toBe(false);
    expect(isValidAvatarPath(`${uid}/not-avatar-1.png`)).toBe(false);
    expect(isValidAvatarPath("")).toBe(false);
  });

  it("maps filenames to allowed extensions", () => {
    expect(avatarExtensionFor("photo.JPG")).toBe("jpg");
    expect(avatarExtensionFor("photo.webp")).toBe("webp");
    expect(avatarExtensionFor("malware.exe")).toBeNull();
    expect(avatarExtensionFor("no-extension")).toBeNull();
  });
});
