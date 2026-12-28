"use client";

import Link from "next/link";

import { cn } from "@/lib/utils/cn";
import { ChevronLeft, ChevronRight } from "lucide-react";

/**
 * Pagination — compact, keyboard-reachable page switching. Either an
 * `onPageChange` callback (client-side state) or an `hrefFor` builder
 * (link-based navigation) — exactly one must be provided.
 */

export interface PaginationProps {
  /** Current page, 1-based. */
  page: number;
  totalPages: number;
  onPageChange?: (page: number) => void;
  /** Returns the URL for a page (link-based navigation). */
  hrefFor?: (page: number) => string;
  /** Accessible name, e.g. "Template library pages". */
  label?: string;
  className?: string;
}

function pageWindow(page: number, totalPages: number): Array<number | "…"> {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, i) => i + 1);
  }
  const pages = new Set<number>([1, totalPages, page - 1, page, page + 1]);
  const sorted = [...pages].filter((p) => p >= 1 && p <= totalPages).sort((a, b) => a - b);
  const result: Array<number | "…"> = [];
  let previous = 0;
  for (const p of sorted) {
    if (p - previous > 1) result.push("…");
    result.push(p);
    previous = p;
  }
  return result;
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  hrefFor,
  label = "Pagination",
  className,
}: PaginationProps) {
  if (totalPages <= 1) return null;
  const clamped = Math.min(Math.max(page, 1), totalPages);
  const canPrev = clamped > 1;
  const canNext = clamped < totalPages;

  const navButtonClass =
    "inline-flex h-10 items-center justify-center gap-1.5 rounded-button border border-border-strong bg-surface px-3 text-sm font-bold text-ink transition-colors duration-(--duration-fast) hover:bg-surface-muted disabled:pointer-events-none disabled:opacity-45";

  function renderPage(p: number | "…", index: number) {
    if (p === "…") {
      return (
        <span key={`ellipsis-${index}`} aria-hidden="true" className="px-1.5 text-sm font-bold text-ink-muted">
          &hellip;
        </span>
      );
    }
    const current = p === clamped;
    const shared = cn(
      "inline-flex h-10 min-w-10 items-center justify-center rounded-button px-2 text-sm font-bold transition-colors duration-(--duration-fast)",
      current
        ? "bg-accent-soft text-accent-strong"
        : "text-ink-secondary hover:bg-surface-muted hover:text-ink"
    );
    if (hrefFor && !current) {
      return (
        <Link key={p} href={hrefFor(p)} className={shared} aria-current={undefined}>
          {p}
        </Link>
      );
    }
    return (
      <button
        key={p}
        type="button"
        onClick={() => onPageChange?.(p)}
        aria-current={current ? "page" : undefined}
        className={shared}
      >
        {p}
      </button>
    );
  }

  return (
    <nav
      aria-label={label}
      className={cn("flex flex-wrap items-center justify-center gap-1.5", className)}
    >
      {hrefFor ? (
        <a
          href={canPrev ? hrefFor(clamped - 1) : undefined}
          aria-disabled={!canPrev}
          className={cn(navButtonClass, !canPrev && "pointer-events-none opacity-45")}
          aria-label="Previous page"
        >
          <ChevronLeft size={16} strokeWidth={2.5} aria-hidden="true" />
          <span>Prev</span>
        </a>
      ) : (
        <button
          type="button"
          onClick={() => onPageChange?.(clamped - 1)}
          disabled={!canPrev}
          className={navButtonClass}
          aria-label="Previous page"
        >
          <ChevronLeft size={16} strokeWidth={2.5} aria-hidden="true" />
          <span>Prev</span>
        </button>
      )}

      {pageWindow(clamped, totalPages).map(renderPage)}

      {hrefFor ? (
        <a
          href={canNext ? hrefFor(clamped + 1) : undefined}
          aria-disabled={!canNext}
          className={cn(navButtonClass, !canNext && "pointer-events-none opacity-45")}
          aria-label="Next page"
        >
          <span>Next</span>
          <ChevronRight size={16} strokeWidth={2.5} aria-hidden="true" />
        </a>
      ) : (
        <button
          type="button"
          onClick={() => onPageChange?.(clamped + 1)}
          disabled={!canNext}
          className={navButtonClass}
          aria-label="Next page"
        >
          <span>Next</span>
          <ChevronRight size={16} strokeWidth={2.5} aria-hidden="true" />
        </button>
      )}
    </nav>
  );
}
