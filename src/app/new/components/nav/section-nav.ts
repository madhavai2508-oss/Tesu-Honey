"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback } from "react";

/**
 * ─────────────────────────────────────────────────────────────
 *  SECTION NAVIGATION
 * ─────────────────────────────────────────────────────────────
 *  "Our honeys" and "Gift packs" are not pages. They are two
 *  sections of the landing page, and the nav has to reach them from
 *  wherever the visitor happens to be standing:
 *
 *    on the landing page   scroll down to the section
 *    anywhere else         go to the landing page, THEN scroll
 *
 *  Those are genuinely two different actions, and a plain <a href>
 *  only does the first one. From `/our-story`, `#our-honeys` makes the
 *  browser look for that id ON THE STORY PAGE, find nothing, and sit
 *  there — the click appears to do nothing at all. That is why every
 *  href in `landing-content.ts` starts with `/`.
 *
 *  WHY THERE IS NO setTimeout HERE
 *
 *  The obvious cross-page fix is "navigate, wait 300ms, scroll". That
 *  is a guess about how long React takes, and it is wrong on a slow
 *  phone and wasteful on a fast laptop. Instead the landing page mounts
 *  `HashScroller`, which scrolls once the section is actually in the
 *  DOM — so the wait is exactly as long as it needs to be, and no
 *  longer.
 * ─────────────────────────────────────────────────────────────
 */

/**
 * The site is served from the root, but `src/app/new/` is where it
 * lives on disk (see `src/proxy.ts`). Opening `/new` directly bypasses
 * the rewrite, so the landing page answers to two pathnames and both
 * have to count as "home" — otherwise the nav silently reverts to
 * full page loads for anyone who lands on `/new`.
 */
export function isHome(pathname: string | null): boolean {
  return pathname === "/" || pathname === "/new";
}

/** Honour the visitor's motion setting rather than assuming smooth. */
function scrollBehaviour(): ScrollBehavior {
  if (typeof window === "undefined") return "auto";
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ? "auto"
    : "smooth";
}

/**
 * Scroll to a section by id. Returns false when the section is not on
 * this page, so the caller can fall back to a real navigation instead
 * of doing nothing.
 *
 * `scrollIntoView` is used rather than a computed `scrollTo` because it
 * already respects `scroll-margin-top`, which is what keeps the section
 * heading clear of the header (see `theme.css`, `#our-honeys`).
 */
/**
 * How far off the mark counts as "did not arrive".
 *
 * Loose enough that a rounded pixel or a sub-pixel layout never triggers
 * a correction, tight enough that stopping in the previous section does.
 */
const LANDING_TOLERANCE = 24;

/** Longest a smooth scroll is given before its landing is checked. */
const SETTLE_TIMEOUT = 1200;

/**
 * Checks, once the scrolling stops, that we actually got there — and
 * finishes the job instantly if we did not.
 *
 * A smooth scroll is not guaranteed to complete. The browser abandons it
 * the moment anything else scrolls the page, and it can also aim at the
 * wrong place if something above the target changes height while the
 * animation is still running. Either way the visitor ends up parked
 * between two sections having asked for one.
 *
 * IT MUST NOT FIGHT THE VISITOR. If they took hold of the page
 * themselves — a wheel, a trackpad, a touch, an arrow key — that is a
 * decision, not a failure, and the correction is abandoned. So this only
 * ever rescues a scroll that died on its own.
 */
function verifyLanding(el: HTMLElement) {
  let cancelled = false;

  const stop = () => {
    cancelled = true;
    cleanup();
  };

  const cleanup = () => {
    window.removeEventListener("wheel", stop);
    window.removeEventListener("touchstart", stop);
    window.removeEventListener("keydown", stop);
    window.removeEventListener("scrollend", check);
    clearTimeout(timer);
  };

  function check() {
    cleanup();
    if (cancelled) return;

    /* `scroll-margin-top` is where the section is SUPPOSED to stop, and
       it is set in CSS — so it is read back rather than assumed. */
    const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
    const off = el.getBoundingClientRect().top - margin;

    if (Math.abs(off) > LANDING_TOLERANCE) {
      el.scrollIntoView({ behavior: "auto", block: "start" });
    }
  }

  /* `scrollend` fires when the scrolling actually finishes, which is the
     right moment and is not guessable. Where it is missing — Safari
     before 17 — the timeout does the same job a little later. */
  const timer = setTimeout(check, SETTLE_TIMEOUT);
  window.addEventListener("scrollend", check, { once: true });
  window.addEventListener("wheel", stop, { once: true, passive: true });
  window.addEventListener("touchstart", stop, { once: true, passive: true });
  window.addEventListener("keydown", stop, { once: true });
}

export function scrollToSection(id: string): boolean {
  const el = document.getElementById(id);
  if (!el) return false;

  const behavior = scrollBehaviour();
  el.scrollIntoView({ behavior, block: "start" });

  /* An instant scroll is already where it was told to go; only the
     animated one can be interrupted or aim short. */
  if (behavior === "smooth") verifyLanding(el);

  return true;
}

export function scrollToTop(): void {
  window.scrollTo({ top: 0, behavior: scrollBehaviour() });
}

/** Split "/#our-honeys" into its route and its section id. */
export function splitHref(href: string): { path: string; hash: string } {
  const at = href.indexOf("#");
  if (at === -1) return { path: href, hash: "" };
  return { path: href.slice(0, at) || "/", hash: href.slice(at + 1) };
}

/**
 * One click handler for every nav link on the site — the header bar,
 * the mobile menu and the footer all route through this, so they can
 * never drift apart in behaviour again.
 *
 * It returns `handled`, and the caller only calls `preventDefault()`
 * when the answer is true. Anything it does NOT handle — `/our-story`,
 * `mailto:`, an outside link — falls through to the browser or to
 * Next's router untouched.
 */
export function useNavigateTo() {
  const pathname = usePathname();
  const router = useRouter();

  return useCallback(
    (href: string): boolean => {
      const { path, hash } = splitHref(href);
      const home = isHome(pathname);

      /* "Home" while already home: go back to the top rather than
         reloading a page the visitor is already looking at. */
      if (!hash && path === "/" && home) {
        scrollToTop();
        /* Drop a stale "#our-honeys" out of the address bar, so a
           refresh does not bounce back down the page. */
        if (window.location.hash) {
          window.history.replaceState(null, "", window.location.pathname);
        }
        return true;
      }

      if (!hash) return false;

      /* A section link, and the section is on this page. */
      if (home && scrollToSection(hash)) {
        /* Written to history so the hash is shareable and Back works,
           but with `pushState` rather than a navigation — Next would
           otherwise re-render the whole route to move the scrollbar. */
        window.history.pushState(null, "", `#${hash}`);
        return true;
      }

      /* A section link from another page. Navigate, and let the landing
         page's `HashScroller` finish the job when it mounts. */
      if (!home) {
        router.push(`${path}#${hash}`);
        return true;
      }

      return false;
    },
    [pathname, router],
  );
}
