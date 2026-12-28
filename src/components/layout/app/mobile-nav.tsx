"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { appNavItems } from "@/config/navigation";
import { cn } from "@/lib/utils/cn";

/**
 * Mobile bottom navigation (below lg): the five primary destinations
 * as comfortable touch targets with visible active states. Fixed to
 * the viewport bottom with safe-area padding so it respects notches
 * and home indicators; page content reserves matching space (the
 * application layout adds bottom padding below lg).
 *
 * Explore Templates and secondary destinations stay reachable through
 * the account menu in the mobile header and the empty states.
 */
export function MobileNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Primary (mobile)"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-canvas lg:hidden"
      style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
    >
      <ul role="list" className="grid grid-cols-5">
        {appNavItems.map((item) => {
          const active =
            pathname === item.href || pathname.startsWith(item.href + "/");
          const Icon = item.icon;
          return (
            <li key={item.href} className="flex">
              <Link
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex min-h-16 flex-1 flex-col items-center justify-center gap-1 px-1 py-2 transition-colors duration-(--duration-fast)",
                  active
                    ? "text-accent-strong"
                    : "text-ink-secondary hover:text-ink"
                )}
              >
                <Icon size={22} strokeWidth={active ? 2.25 : 2} aria-hidden="true" />
                <span
                  className={cn(
                    "text-[0.6875rem] leading-none",
                    active ? "font-extrabold" : "font-bold"
                  )}
                >
                  {item.label}
                </span>
                {/* Active indicator bar — paired with aria-current so the
                    state is never conveyed by colour alone. */}
                <span
                  aria-hidden="true"
                  className={cn(
                    "h-0.5 w-8 rounded-full",
                    active ? "bg-accent-strong" : "bg-transparent"
                  )}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
