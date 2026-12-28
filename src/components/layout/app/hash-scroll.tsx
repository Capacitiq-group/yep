"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/**
 * Scrolls to the element referenced by the current URL hash.
 *
 * Hash targets inside the guarded shell stream in after the session
 * check, so the browser's native anchor scroll often fires before the
 * element exists. This component retries briefly (≈1.6 s max) and also
 * listens for same-page hash changes. Plain scrollIntoView() honours
 * the CSS scroll-behavior (smooth normally; auto under reduced motion).
 */
export function HashScroll() {
  const pathname = usePathname();

  useEffect(() => {
    let attempts = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;

    function tryScroll() {
      const id = window.location.hash.slice(1);
      if (!id) return;
      const el = document.getElementById(id);
      if (el) {
        el.scrollIntoView();
        return;
      }
      attempts += 1;
      if (attempts < 8) {
        timer = setTimeout(tryScroll, 200);
      }
    }

    tryScroll();

    function onHashChange() {
      attempts = 0;
      tryScroll();
    }
    window.addEventListener("hashchange", onHashChange);

    return () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("hashchange", onHashChange);
    };
  }, [pathname]);

  return null;
}
