/**
 * Navigation model — the single source of truth for the application
 * shell (Stage 04).
 *
 * Every navigation surface (desktop sidebar, mobile bottom bar,
 * account menu, page headers) renders from this config, so routes,
 * labels, icons and page titles can never drift apart. Icons come from
 * the one approved family (Lucide — sparkle-free by design direction).
 *
 * Marketing-site navigation remains intentionally separate: the public
 * header has no product nav until a marketing menu is specified.
 */
import {
  BookOpen,
  CirclePlay,
  LayoutTemplate,
  Lightbulb,
  Map,
  UserRound,
  type LucideIcon,
} from "lucide-react";

/** One primary destination in the signed-in application area. */
export interface AppNavItem {
  /** Short label for navigation surfaces. */
  label: string;
  /** Canonical route. */
  href: string;
  /** Page heading shown in the shared page header (h1). */
  title: string;
  /** One-line supporting description under the page heading. */
  subtitle: string;
  /** Leading icon (Lucide), rendered aria-hidden — labels carry meaning. */
  icon: LucideIcon;
}

/**
 * The five primary destinations, in sidebar/bottom-bar order.
 * Now Playing is the post-authentication landing page.
 */
export const appNavItems: AppNavItem[] = [
  {
    label: "Now Playing",
    href: "/app/now",
    title: "Now Playing",
    subtitle: "Your next meaningful move, today.",
    icon: CirclePlay,
  },
  {
    label: "My Seasons",
    href: "/app/seasons",
    title: "My Seasons",
    subtitle: "Journeys of about ninety days, told one scene at a time.",
    icon: Map,
  },
  {
    label: "My Story",
    href: "/app/story",
    title: "My Story",
    subtitle: "The record of what you actually did — kept honestly.",
    icon: BookOpen,
  },
  {
    label: "My Insights",
    href: "/app/insights",
    title: "My Insights",
    subtitle: "Patterns that emerge from your real progress.",
    icon: Lightbulb,
  },
  {
    label: "Myself",
    href: "/app/myself",
    title: "Myself",
    subtitle: "Your profile, preferences and account.",
    icon: UserRound,
  },
];

/**
 * The Template Library entry — accessible from everywhere (sidebar,
 * account menu, empty states) rather than buried in settings. The
 * library itself ships in Stage 06; the route is live now.
 */
export const templatesNavItem = {
  label: "Explore Templates",
  href: "/app/templates",
  title: "Explore Templates",
  subtitle: "Starting points for your next season.",
  icon: LayoutTemplate,
} satisfies AppNavItem;

/** Convenience lookup by pathname (used by tests and shells). */
export function findAppNavItem(
  href: string
): AppNavItem | undefined {
  return [...appNavItems, templatesNavItem].find((item) => item.href === href);
}

/**
 * Marketing-site navigation (Stage 01 convention). Intentionally
 * empty: the public header shows no product nav until a marketing
 * menu is specified; application navigation is the appNavItems above.
 */
export interface NavItem {
  label: string;
  href: string;
}

export const primaryNav: NavItem[] = [];
