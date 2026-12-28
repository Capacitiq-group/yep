import { describe, expect, it } from "vitest";

import { appNavItems, findAppNavItem, templatesNavItem } from "@/config/navigation";

/**
 * Guards the navigation contract: the shell renders links straight
 * from this config, so a missing label, a duplicate route or a broken
 * href here would ship a dead or duplicated destination.
 */
describe("app navigation config", () => {
  it("exposes exactly the five primary destinations in order", () => {
    expect(appNavItems.map((item) => item.label)).toEqual([
      "Now Playing",
      "My Seasons",
      "My Story",
      "My Insights",
      "Myself",
    ]);
  });

  it("uses unique, canonical /app routes", () => {
    const hrefs = appNavItems.map((item) => item.href);
    expect(new Set(hrefs).size).toBe(hrefs.length);
    for (const href of hrefs) {
      expect(href).toMatch(/^\/app\/[a-z]+$/);
    }
    expect(hrefs).toContain("/app/now");
  });

  it("keeps the Template Library a separate, reachable destination", () => {
    expect(templatesNavItem.href).toBe("/app/templates");
    const all = [...appNavItems, templatesNavItem].map((item) => item.href);
    expect(new Set(all).size).toBe(all.length);
  });

  it("gives every destination a title, subtitle and icon", () => {
    for (const item of [...appNavItems, templatesNavItem]) {
      expect(item.label.length).toBeGreaterThan(0);
      expect(item.title.length).toBeGreaterThan(0);
      expect(item.subtitle.length).toBeGreaterThan(0);
      expect(item.icon).toBeDefined();
    }
  });

  it("resolves lookups by href", () => {
    expect(findAppNavItem("/app/now")?.title).toBe("Now Playing");
    expect(findAppNavItem("/app/templates")?.label).toBe("Explore Templates");
    expect(findAppNavItem("/app/unknown")).toBeUndefined();
  });
});
