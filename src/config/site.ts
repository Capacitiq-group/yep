/**
 * Product identity strings — the single source of truth for brand copy
 * used in metadata, layout chrome and marketing surfaces.
 * Copy is taken verbatim from the product definition (Stage 01 brief);
 * do not paraphrase it into new claims.
 */
export const siteConfig = {
  name: "Yep",
  positioning:
    "ChatGPT answers when you ask. Yep shows up and keeps your story going.",
  promise: "When life changes, your plan changes with it.",
  principle:
    "People should not have to fit into the software. The software should adapt to people.",
  description:
    "Yep is an intelligent personal progress platform. Turn ambitions into living journeys, receive practical daily guidance, adapt plans when circumstances change, and document genuine progress.",
  url: process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000",
  repository: "https://github.com/Capacitiq-group/yep",
} as const;
