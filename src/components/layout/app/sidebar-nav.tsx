"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { appNavItems, templatesNavItem } from "@/config/navigation";
import { cn } from "@/lib/utils/cn";

/**
 * Sidebar navigation list with active-state tracking. Rendered on
 * desktop (lg+) inside the app sidebar; icons are decorative, every
 * item carries a visible text label so navigation never relies on
 * colour or icons alone.
 */
export function SidebarNav() {
  const pathname = usePathname();

  return (
    <nav aria-label="Primary" className="flex flex-1 flex-col gap-1 px-3">
      {appNavItems.map((item) => {
        const active = pathname === item.href || pathname.startsWith(item.href + "/");
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-bold transition-colors duration-(--duration-fast)",
              active
                ? "bg-accent-soft text-accent-strong"
                : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
            )}
          >
            <Icon size={20} strokeWidth={active ? 2.25 : 2} aria-hidden="true" />
            <span className="truncate">{item.label}</span>
          </Link>
        );
      })}

      {/* Divider + the ever-present Template Library entry */}
      <div
        role="separator"
        aria-orientation="horizontal"
        className="mx-1 my-2 border-t border-border"
      />
      <TemplateLink active={pathname === templatesNavItem.href} />
    </nav>
  );
}

function TemplateLink({ active }: { active: boolean }) {
  const Icon = templatesNavItem.icon;
  return (
    <Link
      href={templatesNavItem.href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex h-11 items-center gap-3 rounded-lg px-3 text-sm font-bold transition-colors duration-(--duration-fast)",
        active
          ? "bg-accent-soft text-accent-strong"
          : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
      )}
    >
      <Icon size={20} strokeWidth={active ? 2.25 : 2} aria-hidden="true" />
      <span className="truncate">{templatesNavItem.label}</span>
    </Link>
  );
}
