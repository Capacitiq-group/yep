import { Briefcase, GraduationCap, HeartHandshake, Plane, Sprout, Wallet } from "lucide-react";

import type { TemplateCategory, TemplateCategoryId } from "@/features/templates/types";

/**
 * The six Template Library categories (Stage 06).
 *
 * Distinct-but-consistent: every category gets the same chip treatment
 * and its own Lucide icon — categories are told apart by name and icon,
 * never by new ad-hoc brand colours (the approved palette stays closed).
 */

export const templateCategories: TemplateCategory[] = [
  {
    id: "money_finance",
    name: "Money & Finance",
    description: "Budgets, savings and a calmer picture of your money.",
    icon: Wallet,
  },
  {
    id: "education_learning",
    name: "Education & Learning",
    description: "Exams, assignments and skills you actually finish.",
    icon: GraduationCap,
  },
  {
    id: "business_career",
    name: "Business & Career",
    description: "Moves that grow your work, business or next role.",
    icon: Briefcase,
  },
  {
    id: "personal_development",
    name: "Personal Development",
    description: "Strengths, routines and the habits you choose on purpose.",
    icon: Sprout,
  },
  {
    id: "life_events",
    name: "Life Events & Experiences",
    description: "The milestones worth planning for — big days and big moves.",
    icon: Plane,
  },
  {
    id: "wellbeing_relationships",
    name: "Wellbeing & Relationships",
    description: "Feeling better and staying close to the people who matter.",
    icon: HeartHandshake,
  },
];

const categoryIndex = new Map<TemplateCategoryId, TemplateCategory>(
  templateCategories.map((category) => [category.id, category])
);

export function getTemplateCategory(id: TemplateCategoryId): TemplateCategory {
  const category = categoryIndex.get(id);
  if (!category) {
    throw new Error(`Unknown template category: ${id}`);
  }
  return category;
}

export function isTemplateCategoryId(value: unknown): value is TemplateCategoryId {
  return categoryIndex.has(value as TemplateCategoryId);
}
