#!/usr/bin/env node
/**
 * Contrast gate — verifies that the semantic design tokens in
 * src/app/globals.css meet WCAG 2.1 contrast requirements for the
 * foreground/background pairs the product actually renders.
 *
 * The approved Yep palette (decision 0005):
 *   off-white   #EFEFEF   light surfaces and backgrounds
 *   lemon-lime  #E8FF40   primary highlights and selected accents
 *   deep green  #203627   dark foundation, text, dark-mode surfaces
 *   sky blue    #9DC4D5   supporting colour and secondary surfaces
 *
 * Usage: node scripts/check-contrast.mjs   (exit 1 on any failure)
 */

import { readFileSync } from "node:fs";

const CSS_PATH = new URL("../src/app/globals.css", import.meta.url);

/* ── WCAG relative luminance / contrast ratio ──────────────────────── */

function luminance(hex) {
  const value = hex.replace("#", "").toLowerCase();
  if (!/^[0-9a-f]{6}$/.test(value)) {
    throw new Error(`Not a 6-digit hex colour: ${hex}`);
  }
  const [r, g, b] = [0, 2, 4].map((i) => {
    const channel = Number.parseInt(value.slice(i, i + 2), 16) / 255;
    return channel <= 0.03928
      ? channel / 12.92
      : Math.pow((channel + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(fgHex, bgHex) {
  const l1 = luminance(fgHex);
  const l2 = luminance(bgHex);
  const [lighter, darker] = l1 >= l2 ? [l1, l2] : [l2, l1];
  return (lighter + 0.05) / (darker + 0.05);
}

/* ── Token extraction from globals.css ─────────────────────────────── */

function extractBlock(css, selector) {
  const start = css.indexOf(selector);
  if (start === -1) throw new Error(`Missing selector: ${selector}`);
  const open = css.indexOf("{", start);
  let depth = 1;
  let i = open + 1;
  while (depth > 0 && i < css.length) {
    if (css[i] === "{") depth += 1;
    if (css[i] === "}") depth -= 1;
    i += 1;
  }
  const body = css.slice(open + 1, i - 1);
  const tokens = {};
  for (const match of body.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-fA-F]{6})/g)) {
    tokens[match[1]] = match[2].toLowerCase();
  }
  return tokens;
}

const css = readFileSync(CSS_PATH, "utf8");
const light = extractBlock(css, ":root");
const dark = extractBlock(css, '[data-theme="dark"]');

/* ── Required pairs ──────────────────────────────────────────────────
 * AA for body text (≥4.5) and for text placed on soft washes. Focus
 * rings, borders and component boundaries are checked for ≥3:1 (WCAG
 * 1.4.11 non-text contrast) so controls and indicators stay
 * perceivable. Note: WCAG 1.4.11 does not require contrast for a
 * component boundary whose function is identified by a text label —
 * the lime primary button is identified by its label and text weight,
 * so lime-on-canvas is deliberately not gated.
 * ──────────────────────────────────────────────────────────────────── */

const PAIRS = [
  // [theme, foreground token, background token, minimum, description]
  ["light", "ink", "canvas", 7, "primary text on page background"],
  ["light", "ink", "surface", 7, "primary text on cards"],
  ["light", "ink", "surface-muted", 7, "primary text on muted bands"],
  ["light", "ink-secondary", "canvas", 4.5, "secondary text on page"],
  ["light", "ink-secondary", "surface", 4.5, "secondary text on cards"],
  ["light", "ink-muted", "canvas", 4.5, "captions on page"],
  ["light", "accent-strong", "canvas", 4.5, "accent text/links on page"],
  ["light", "accent-strong", "surface", 4.5, "accent text/links on cards"],
  ["light", "accent-strong", "accent-soft", 4.5, "accent text on lime wash"],
  ["light", "accent-contrast", "accent", 4.5, "label on lime primary button"],
  ["light", "accent-contrast", "accent-hover", 4.5, "label on lime hover"],
  ["light", "ink", "accent", 4.5, "ink on lime highlights"],
  ["light", "danger-contrast", "danger", 4.5, "label on danger button"],
  ["light", "positive", "canvas", 4.5, "success text on page"],
  ["light", "warning", "canvas", 4.5, "warning text on page"],
  ["light", "danger", "canvas", 4.5, "error text on page"],
  ["light", "info", "canvas", 4.5, "info text on page"],
  ["light", "ring", "canvas", 3, "focus ring on page"],
  ["light", "ring", "surface", 3, "focus ring on cards"],
  ["light", "border-strong", "canvas", 3, "strong borders/inputs on page"],
  ["light", "border-strong", "surface", 3, "strong borders/inputs on cards"],

  ["dark", "ink", "canvas", 7, "primary text on deep-green page"],
  ["dark", "ink", "surface", 7, "primary text on deep-green cards"],
  ["dark", "ink", "surface-elevated", 7, "primary text on elevated surfaces"],
  ["dark", "ink-secondary", "canvas", 4.5, "secondary text on page"],
  ["dark", "ink-secondary", "surface", 4.5, "secondary text on cards"],
  ["dark", "ink-muted", "canvas", 4.5, "captions on page"],
  ["dark", "accent-strong", "canvas", 4.5, "accent text (lime) on page"],
  ["dark", "accent-strong", "surface", 4.5, "accent text (lime) on cards"],
  ["dark", "accent-contrast", "accent", 4.5, "label on lime primary button"],
  ["dark", "accent-contrast", "accent-hover", 4.5, "label on lime hover"],
  ["dark", "danger-contrast", "danger", 3, "label on danger fills"],
  ["dark", "positive", "canvas", 4.5, "success text on page"],
  ["dark", "warning", "canvas", 4.5, "warning text on page"],
  ["dark", "danger", "canvas", 4.5, "error text on page"],
  ["dark", "info", "canvas", 4.5, "info text (sky blue) on page"],
  ["dark", "ring", "canvas", 3, "focus ring on page"],
  ["dark", "ring", "surface", 3, "focus ring on cards"],
  ["dark", "border-strong", "canvas", 3, "strong borders/inputs on page"],
  ["dark", "border-strong", "surface", 3, "strong borders/inputs on cards"],
];

/* ── Approved-palette guardrails ───────────────────────────────────── */

const REQUIRED_LIGHT = { canvas: "#efefef", accent: "#e8ff40" };
const REQUIRED_DARK = { canvas: null, accent: "#e8ff40" }; // canvas = deep-green family, checked below
const PROHIBITED = [
  "#faf7f2", // old warm-paper canvas (beige)
  "#f4efe7", // old muted band (beige)
  "#e7e0d4", // old border (beige)
  "#d2c3ae", // old strong border (beige)
  "#c2410c", // old ember accent (burnt orange)
  "#9a3412", // old ember strong (rust)
  "#7c2d12", // old ember hover (brown)
  "#faeadd", // old accent soft (beige)
  "#ecc9ae", // old accent border (beige)
  "#e8703c", // old dark-theme accent (orange)
  "#f0925e", // old dark-theme accent strong (orange)
  "#f5a87c", // old dark-theme accent hover (orange)
  "#59311b", // old dark accent border (brown)
  "#3a2417", // old dark accent soft (brown)
  "#17120e", // old dark canvas (near-black brown)
  "#211a14", // old dark surface (brown)
  "#2b231c", // old dark elevated (brown)
  "#2a221b", // old dark muted (brown)
  "#38302a", // old dark border (brown)
  "#54483c", // old dark strong border (brown)
  "#8a4d0b", // old warning (brown-orange)
];

let failures = 0;

function check(themeName, tokens, [, fg, bg, min, description]) {
  const fgValue = tokens[fg];
  const bgValue = tokens[bg];
  if (!fgValue || !bgValue) {
    console.error(`  MISSING  ${themeName}: --${fg} or --${bg} not found`);
    failures += 1;
    return;
  }
  const ratio = contrast(fgValue, bgValue);
  const pass = ratio >= min;
  if (!pass) failures += 1;
  console.log(
    `  ${pass ? "pass" : "FAIL"}   ${themeName.padEnd(5)} ` +
      `${ratio.toFixed(2).padStart(5)}:1 (min ${min})  ` +
      `--${fg} on --${bg} — ${description}`
  );
}

console.log("Light theme (:root)");
for (const pair of PAIRS.filter(([theme]) => theme === "light")) {
  check("light", light, pair);
}

console.log("\nDark theme ([data-theme=\"dark\"])");
for (const pair of PAIRS.filter(([theme]) => theme === "dark")) {
  check("dark", dark, pair);
}

console.log("\nPalette guardrails");
for (const [token, expected] of Object.entries(REQUIRED_LIGHT)) {
  if (expected && light[token] !== expected) {
    console.error(`  FAIL   light --${token} is ${light[token]}, expected ${expected}`);
    failures += 1;
  } else {
    console.log(`  pass   light --${token} = ${light[token]}`);
  }
}
for (const [token, expected] of Object.entries(REQUIRED_DARK)) {
  if (expected && dark[token] !== expected) {
    console.error(`  FAIL   dark --${token} is ${dark[token]}, expected ${expected}`);
    failures += 1;
  } else {
    console.log(`  pass   dark --${token} = ${dark[token]}`);
  }
}
// Dark foundation must be a deep-green family colour (green channel
// above red, dark but not pure black — luminance strictly above 0).
function isDeepGreenFoundation(hex) {
  const value = hex.replace("#", "");
  const [r, g, b] = [0, 2, 4].map((i) =>
    Number.parseInt(value.slice(i, i + 2), 16)
  );
  return g > r && luminance(hex) > 0.008 && b <= g;
}
const darkCanvas = dark.canvas ?? "";
if (!darkCanvas || !isDeepGreenFoundation(darkCanvas)) {
  console.error(`  FAIL   dark canvas ${darkCanvas} is not a deep-green foundation`);
  failures += 1;
} else {
  console.log(`  pass   dark canvas ${darkCanvas} is a deep-green foundation`);
}
for (const hex of PROHIBITED) {
  const inLight = Object.values(light).includes(hex);
  const inDark = Object.values(dark).includes(hex);
  if (inLight || inDark) {
    console.error(`  FAIL   prohibited colour ${hex} still present as a token`);
    failures += 1;
  } else {
    console.log(`  pass   ${hex} removed`);
  }
}

console.log(
  failures === 0
    ? "\nAll contrast and palette checks passed."
    : `\n${failures} check(s) failed.`
);
process.exit(failures === 0 ? 0 : 1);
