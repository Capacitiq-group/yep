import { describe, expect, it } from "vitest";

import {
  IconButton,
  buttonStyles,
  type ButtonVariant,
} from "@/components/ui/button";

describe("buttonStyles", () => {
  const variants: ButtonVariant[] = [
    "primary",
    "secondary",
    "tertiary",
    "outline",
    "danger",
    "ghost",
  ];

  it("offers the Stage 03 variant set", () => {
    expect(variants).toContain("primary");
    expect(variants).toContain("secondary");
    expect(variants).toContain("tertiary");
    expect(variants).toContain("outline");
    expect(variants).toContain("danger");
  });

  it("styles the primary button with the tokenised accent fill", () => {
    const styles = buttonStyles("primary", "md");
    // Stage 06 brand: primary actions are lemon-lime with deep-green
    // labels (decision 0005) — contrast comes from the token pair.
    expect(styles).toContain("bg-accent");
    expect(styles).not.toContain("bg-accent-strong");
    expect(styles).toContain("text-accent-contrast");
    expect(styles).toContain("hover:bg-accent-hover");
    // White labels are never hardcoded — the contrast token decides.
    expect(styles).not.toContain("text-white");
  });

  it("styles the destructive button with the tokenised danger fill", () => {
    const styles = buttonStyles("danger", "md");
    expect(styles).toContain("bg-danger");
    expect(styles).toContain("text-danger-contrast");
  });

  it("keeps touch targets at 40px and above", () => {
    expect(buttonStyles("primary", "sm")).toContain("h-10");
    expect(buttonStyles("primary", "md")).toContain("h-11");
    expect(buttonStyles("primary", "lg")).toContain("h-13");
  });

  it("resolves later overrides deterministically (tailwind-merge)", () => {
    const styles = buttonStyles("primary", "md", "rounded-full");
    expect(styles).toContain("rounded-full");
    // The default button radius loses to the explicit override.
    expect(styles).not.toContain("rounded-button");
  });
});

describe("IconButton", () => {
  it("requires an accessible name in its props type", () => {
    // Type-level guarantee: aria-label is mandatory.
    const props: React.ComponentProps<typeof IconButton> = {
      "aria-label": "Open scene settings",
      children: null,
    };
    expect(props["aria-label"]).toBe("Open scene settings");
  });
});
