import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

/**
 * Brand & public entry guarantees (Stage 06).
 *
 * These assertions read the source of the public-facing surfaces:
 *  1. The approved palette (off-white #EFEFEF, lemon-lime #E8FF40,
 *     deep green #203627, sky blue #9DC4D5) is in effect, and the
 *     prohibited beige/rust/orange/brown tokens are gone.
 *  2. No internal development-stage content reaches the public
 *     product.
 *  3. The public entry screen presents the product, not the project.
 *
 * The same palette rules are enforced numerically by
 * scripts/check-contrast.mjs (WCAG ratios); this file guards the
 * identity itself.
 */

const read = (path: string) => readFileSync(path, "utf8");

const css = read("src/app/globals.css");

const APPROVED = {
  offWhite: "#efefef",
  lemonLime: "#e8ff40",
  deepGreen: "#203627",
  skyBlue: "#9dc4d5",
};

/** The old provisional palette — none of it may remain as a token. */
const PROHIBITED = [
  "#faf7f2",
  "#f4efe7",
  "#e7e0d4",
  "#d2c3ae",
  "#241d17",
  "#5d544a",
  "#6e6356",
  "#c2410c",
  "#9a3412",
  "#7c2d12",
  "#faeadd",
  "#ecc9ae",
  "#17120e",
  "#211a14",
  "#2b231c",
  "#2a221b",
  "#38302a",
  "#54483c",
  "#e8703c",
  "#f0925e",
  "#f5a87c",
  "#3a2417",
  "#59311b",
  "#8a4d0b",
];

describe("brand tokens", () => {
  it("uses the approved off-white as the light canvas", () => {
    expect(css).toMatch(/--canvas:\s*#efefef/i);
  });

  it("uses lemon-lime as the primary accent", () => {
    expect(css).toMatch(/--accent:\s*#e8ff40/i);
  });

  it("uses deep green as text on light surfaces", () => {
    expect(css).toMatch(/--ink:\s*#203627/i);
  });

  it("keeps the approved sky blue in the system", () => {
    expect(css).toMatch(/--sky:\s*#9dc4d5/i);
  });

  it("builds dark mode on a deep-green foundation, not pure black", () => {
    const darkBlock = css.slice(css.indexOf('[data-theme="dark"]'));
    expect(darkBlock).toMatch(/--canvas:\s*#182420/i);
    expect(darkBlock).toMatch(/--surface:\s*#203627/i);
    // Prohibit a pure black foundation explicitly.
    expect(darkBlock).not.toMatch(/--canvas:\s*#000000/i);
  });

  it("contains none of the old beige/rust/orange/brown tokens", () => {
    const tokenValues = [...css.matchAll(/--[\w-]+:\s*(#[0-9a-fA-F]{6})/g)].map(
      (match) => match[1].toLowerCase()
    );
    for (const hex of PROHIBITED) {
      expect(
        tokenValues,
        `prohibited colour ${hex} still present as a token`
      ).not.toContain(hex);
    }
  });

  it("renders the approved palette in every token block", () => {
    const allValues = [...css.matchAll(/#[0-9a-fA-F]{6}/g)].map((match) =>
      match[0].toLowerCase()
    );
    for (const hex of Object.values(APPROVED)) {
      expect(allValues, `${hex} missing from the token system`).toContain(hex);
    }
  });

  it("defines no gradients anywhere in the stylesheet", () => {
    expect(css).not.toMatch(/linear-gradient|radial-gradient|conic-gradient/);
  });
});

describe("primary button identity", () => {
  const button = read("src/components/ui/button.tsx");

  it("renders primary buttons in lemon-lime with deep-green labels", () => {
    expect(button).toMatch(/bg-accent text-accent-contrast/);
  });

  it("no longer renders primary buttons in the old rust colour", () => {
    expect(button).not.toMatch(/bg-accent-strong text-accent-contrast/);
  });
});

describe("app icon and theme colour", () => {
  it("presents the brand colours in the favicon", () => {
    const icon = read("src/app/icon.svg");
    expect(icon).toMatch(/fill="#203627"/i);
    expect(icon).toMatch(/#e8ff40/i);
    expect(icon).not.toMatch(/#9a3412/i);
  });

  it("uses brand colours for the browser theme colour", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout).toMatch(/color:\s*"#efefef"/i);
    expect(layout).toMatch(/color:\s*"#182420"/i);
    expect(layout).not.toMatch(/#faf7f2|#17120e/i);
  });
});

describe("public entry experience", () => {
  const homepage = read("src/app/(marketing)/page.tsx");

  it("welcomes visitors with the intended headline", () => {
    expect(homepage).toContain("Your life. Your direction.");
    expect(homepage).toContain("Your pace.");
  });

  it("explains what Yep does in one honest paragraph", () => {
    expect(homepage).toContain(
      "A place to organise what matters, work towards your goals and keep track of the progress you make along the way."
    );
  });

  it("links sign in and create account to the existing auth routes", () => {
    expect(homepage).toMatch(/href="\/login"/);
    expect(homepage).toMatch(/href="\/register"/);
  });

  it("contains no development-stage content", () => {
    expect(homepage).not.toMatch(/Stage 0?\d/);
    expect(homepage).not.toMatch(/design-system/i);
    expect(homepage).not.toContain("Inside this release");
  });
});

describe("no development content in public chrome", () => {
  it("removes the stage badge from the public header", () => {
    const header = read("src/components/layout/site-header.tsx");
    expect(header).not.toMatch(/Stage 0?\d/);
    expect(header).not.toMatch(/Design system/);
  });

  it("removes stage references, the design-system link and stack details from the public footer", () => {
    const footer = read("src/components/layout/site-footer.tsx");
    expect(footer).not.toMatch(/Stage 0?\d/);
    expect(footer).not.toMatch(/stage 0?\d of 20/i);
    expect(footer).not.toMatch(/\/design-system/);
    expect(footer).not.toMatch(/Next\.js on Vercel/);
    expect(footer).not.toMatch(/Supabase backend/);
  });

  it("removes stage references from the signed-in shell footer", () => {
    const layout = read("src/app/(application)/layout.tsx");
    expect(layout).not.toMatch(/of 20/);
    expect(layout).not.toMatch(/Stage 0?\d of/);
  });

  it("removes the design-system page from public navigation entirely", () => {
    // The page must exist as developer documentation…
    const page = read("src/app/(marketing)/design-system/page.tsx");
    expect(page).toContain("designSystemEnabled");
    // …but render a 404 unless explicitly enabled for developers.
    expect(page).toMatch(/NODE_ENV.*development|YEP_ENABLE_DESIGN_SYSTEM/);
  });

  it("routes signed-in users away from the public entry page", () => {
    const proxy = read("src/proxy.ts");
    expect(proxy).toMatch(/if \(user && pathname === "\/"\)/);
    expect(proxy).toMatch(/\/app\/now/);
  });
});
