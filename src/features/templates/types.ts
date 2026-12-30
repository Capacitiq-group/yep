import type { LucideIcon } from "lucide-react";

/**
 * Template Library domain types (Stage 06).
 *
 * Curated templates are version-controlled seed data: they are authored
 * in the repository, shipped with the build, and never written through
 * the client. Users personalise copies of them — the shared definition
 * is immutable by construction (there is no write path to it).
 *
 * Stage 07 (plan building) will consume a saved, personalised
 * selection (see docs/TEMPLATES.md) — it never mutates these types'
 * shared catalogue rows.
 */

/* ── Categories ─────────────────────────────────────────────────────── */

export type TemplateCategoryId =
  | "money_finance"
  | "education_learning"
  | "business_career"
  | "personal_development"
  | "life_events"
  | "wellbeing_relationships";

export interface TemplateCategory {
  id: TemplateCategoryId;
  name: string;
  /** One short sentence shown under the category chip / heading. */
  description: string;
  icon: LucideIcon;
}

/* ── Templates ──────────────────────────────────────────────────────── */

export interface TemplateMilestone {
  /** Stable machine id (snake_case), unique within the template. */
  id: string;
  title: string;
  /** One sentence on what makes this milestone done. */
  description: string;
}

export interface TemplateActivity {
  /** Stable machine id (snake_case), unique within the template. */
  id: string;
  title: string;
  /** The milestone this activity contributes to. */
  milestoneId: string;
}

export interface TemplateDefinition {
  /** URL-safe machine id, unique across the catalogue. */
  slug: string;
  name: string;
  categoryId: TemplateCategoryId;
  /** One-line "what this is for" — shown on the card and preview. */
  purpose: string;
  /** Full description shown in the preview. */
  description: string;
  /** The concrete result a user works towards. */
  outcome: string;
  /**
   * The circumstances this template fits best — three to five concrete
   * statements shown in the preview so users can self-select honestly.
   */
  suitedFor: string[];
  /**
   * What a user should have ready before starting — three to five
   * concrete, obtainable items (no paid tools, no document demands).
   */
  prepare: string[];
  milestones: TemplateMilestone[];
  activities: TemplateActivity[];
  /**
   * Human suggestion, never a deadline: how long this typically takes
   * when the rhythm holds. `null` = open-ended / rhythm-based.
   */
  suggestedDuration: string | null;
  /**
   * Approximate length in weeks, only used for ordering/display hints.
   * `null` = open-ended.
   */
  suggestedDurationWeeks: number | null;
  /** ISO date the template was added to the library. */
  addedAt: string;
  /** Featured templates appear in the library's featured rail. */
  featured: boolean;
}
