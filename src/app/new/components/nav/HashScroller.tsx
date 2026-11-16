"use client";

import { useEffect } from "react";
import { scrollToSection } from "./section-nav";

/**
 * ─────────────────────────────────────────────────────────────
 *  HASH SCROLLER — mounted once, on the landing page
 * ─────────────────────────────────────────────────────────────
 *  Two arrivals need this, and neither is handled by the browser:
 *
 *    1. FROM ANOTHER PAGE.  `/our-story` → `/#our-honeys`. The router
 *       swaps the route on the client; there is no document load, so
 *       the browser never looks at the hash.
 *
 *    2. A DIRECT HIT ON `/#our-honeys`.  There IS a document load here,
 *       but the browser resolves the hash against the first HTML it
 *       receives. If the section has not painted yet it gives up
 *       quietly and leaves the visitor at the top.
 *
 *  Both are fixed by scrolling once this component mounts, because by
 *  then the sections are in the DOM.
 *
 *  THE FRAME, AND WHY IT IS NOT A TIMEOUT
 *
 *  On a fresh load the browser restores its own scroll position after
 *  hydration; scrolling in the same tick gets overwritten. One
 *  `requestAnimationFrame` puts this after that, which is a real
 *  ordering guarantee — unlike `setTimeout(…, 300)`, which is a guess
 *  that breaks on a slow phone.
 * ─────────────────────────────────────────────────────────────
 */
export function HashScroller() {
  useEffect(() => {
    const id = window.location.hash.slice(1);
    if (!id) return;

    const frame = requestAnimationFrame(() => scrollToSection(id));
    return () => cancelAnimationFrame(frame);
  }, []);

  /**
   * Back and Forward across in-page sections.
   *
   * The header writes `#our-honeys` into history with `pushState`, so
   * pressing Back changes the hash without any navigation at all. React
   * does not re-render and the effect above does not run again — so the
   * browser would sit exactly where it was, and Back would look broken.
   */
  useEffect(() => {
    const onPop = () => {
      const id = window.location.hash.slice(1);
      if (id) scrollToSection(id);
      else window.scrollTo({ top: 0, behavior: "auto" });
    };

    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  return null;
}
