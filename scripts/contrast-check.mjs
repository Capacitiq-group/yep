#!/usr/bin/env node
/**
 * WCAG contrast governance for the Yep design tokens.
 *
 * Parses the custom properties from src/app/globals.css (light + dark
 * scopes) and verifies every foreground/background pair that components
 * actually rely on. Text pairs must reach 4.5:1; large text and UI
 * boundaries must reach 3:1.
 *
 * Usage: node scripts/contrast-check.mjs
 * Exit code 1 when any pair fails, so it can gate CI.
 */

import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const cssPath = join(root, "src", "app", "globals.css");
const css = readFileSync(cssPath, "utf8");

/* ── Parse scopes ──────────────────────────────────────────────────── */

function parseScope(header) {
  // Match the actual selector declaration, not comment mentions:
  // the selector must be (near-)immediately followed by "{".
  const declaration = new RegExp(
    header.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "\\s*\\{"
  );
  const match = declaration.exec(css);
  if (!match) return {};
  const open = match.index + match[0].length - 1;
  let depth = 1;
  let end = open;
  while (depth > 0 && end < css.length - 1) {
    end += 1;
    if (css[end] === "{") depth += 1;
    if (css[end] === "}") depth -= 1;
  }
  const body = css.slice(open + 1, end);
  const tokens = {};
  for (const tokenMatch of body.matchAll(/--([\w-]+):\s*(#[0-9a-fA-F]{3,8})\s*;/g)) {
    tokens[tokenMatch[1]] = tokenMatch[2];
  }
  return tokens;
}

const scopes = {
  light: parseScope(":root"),
  dark: parseScope('[data-theme="dark"]'),
};

/* ── Contrast maths ────────────────────────────────────────────────── */

function hexToRgb(hex) {
  const value = hex.replace("#", "");
  const full =
    value.length === 3
      ? value
          .split("")
          .map((c) => c + c)
          .join("")
      : value;
  return [0, 2, 4].map((i) => parseInt(full.slice(i, i + 2), 16));
}

function luminance([r, g, b]) {
  const [sr, sg, sb] = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * sr + 0.7152 * sg + 0.0722 * sb;
}

function contrast(a, b) {
  const [la, lb] = [luminance(hexToRgb(a)), luminance(hexToRgb(b))];
  const [hi, lo] = la >= lb ? [la, lb] : [lb, la];
  return (hi + 0.05) / (lo + 0.05);
}

/* ── Required pairs ────────────────────────────────────────────────── */

// [foreground, background, minimum ratio, label]
const pairs = [
  ["ink", "canvas", 4.5, "primary text on page"],
  ["ink", "surface", 4.5, "primary text on cards"],
  ["ink", "surface-muted", 4.5, "primary text on muted bands"],
  ["ink-secondary", "canvas", 4.5, "secondary text on page"],
  ["ink-secondary", "surface", 4.5, "secondary text on cards"],
  ["ink-secondary", "surface-muted", 4.5, "secondary text on muted bands"],
  ["ink-muted", "canvas", 4.5, "captions on page"],
  ["ink-muted", "surface", 4.5, "captions on cards"],
  ["accent-strong", "canvas", 4.5, "accent text/links on page"],
  ["accent-strong", "surface", 4.5, "accent text/links on cards"],
  ["accent-strong", "accent-soft", 4.5, "accent text on soft chips"],
  ["positive", "canvas", 4.5, "success text on page"],
  ["positive", "positive-soft", 4.5, "success text on soft"],
  ["warning", "canvas", 4.5, "warning text on page"],
  ["warning", "surface", 4.5, "warning text on cards"],
  ["warning", "warning-soft", 4.5, "warning text on soft"],
  ["danger", "canvas", 4.5, "danger text on page"],
  ["danger", "surface", 4.5, "danger text on cards"],
  ["danger", "danger-soft", 4.5, "danger text on soft"],
  ["info", "canvas", 4.5, "info text on page"],
  ["info", "surface", 4.5, "info text on cards"],
  ["info", "info-soft", 4.5, "info text on soft"],
  ["ink", "accent-soft", 4.5, "body text on featured cards"],
  ["ink", "positive-soft", 4.5, "body text on success soft"],
  ["ink", "danger-soft", 4.5, "body text on danger soft"],
  ["ink", "warning-soft", 4.5, "body text on warning soft"],
  ["ink", "info-soft", 4.5, "body text on info soft"],
  ["accent-contrast", "accent-strong", 4.5, "primary button label"],
  ["accent-contrast", "accent-strong-hover", 4.5, "primary button label on hover"],
  ["danger-contrast", "danger", 4.5, "destructive button label"],
  ["danger-contrast", "danger-hover", 4.5, "destructive button label on hover"],
  ["accent", "canvas", 3, "accent graphics/icons on page"],
  ["accent", "surface", 3, "accent graphics/icons on cards"],
  ["positive", "surface", 3, "success graphics on cards"],
  ["warning", "surface", 3, "warning graphics on cards"],
  ["danger", "surface", 3, "danger graphics on cards"],
  ["info", "surface", 3, "info graphics on cards"],
  ["border-strong", "surface", 1.6, "input borders remain visible (advisory)"],
  ["border", "canvas", 1.15, "card borders remain visible (advisory)"],
];

let failures = 0;
let advisoryFailures = 0;

for (const [scope, tokens] of Object.entries(scopes)) {
  console.log(`\n── ${scope} theme ──`);
  for (const [fg, bg, min, label] of pairs) {
    const fgValue = fg.startsWith("#") ? fg : tokens[fg];
    const bgValue = bg.startsWith("#") ? bg : tokens[bg];
    if (!fgValue || !bgValue) {
      console.log(`  MISSING  ${fg} or ${bg} is not defined in ${scope}`);
      failures += 1;
      continue;
    }
    const ratio = contrast(fgValue, bgValue);
    const ok = ratio >= min;
    const advisory = min < 3;
    if (!ok) {
      if (advisory) advisoryFailures += 1;
      else failures += 1;
    }
    console.log(
      `  ${ok ? "PASS" : "FAIL"}  ${ratio.toFixed(2).padStart(6)}:1  min ${min}:1  ${fg} on ${bg} — ${label}`
    );
  }
}

console.log(
  `\n${failures} hard failure(s), ${advisoryFailures} advisory failure(s).`
);
process.exit(failures === 0 ? 0 : 1);
