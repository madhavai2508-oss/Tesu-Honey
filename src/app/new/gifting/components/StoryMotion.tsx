"use client";

import { useEffect } from "react";

/**
 * ─────────────────────────────────────────────────────────────
 *  STORY MOTION — each beat arrives as it is reached
 * ─────────────────────────────────────────────────────────────
 *  Anything marked `data-reveal` rises and fades in the first time it
 *  scrolls into view.
 *
 *  CONTENT IS NEVER HIDDEN BY DEFAULT. The server renders every element
 *  visible. This runs after hydration and only marks elements that are
 *  still below the fold as pending, so nothing on the first screen can
 *  flash out and back in — and without JavaScript, or with reduced
 *  motion requested, the page is simply static.
 *
 *  One IntersectionObserver, no scroll listener; each element is watched
 *  until it is revealed once, then released. The CSS side is the
 *  "STORY MOTION" block in gifting.css — transform and opacity only.
 * ─────────────────────────────────────────────────────────────
 */
export function StoryMotion() {
  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const root = document.querySelector(".dg");
    if (!root) return;

    /* Measure everything first, then write — one layout read, no thrash. */
    const fold = window.innerHeight * 0.92;
    const below = Array.from(root.querySelectorAll<HTMLElement>("[data-reveal]")).filter(
      (el) => el.getBoundingClientRect().top > fold,
    );
    below.forEach((el) => {
      el.dataset.pending = "";
    });

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const el = entry.target as HTMLElement;
          delete el.dataset.pending;
          io.unobserve(el);
        }
      },
      { rootMargin: "0px 0px -10% 0px" },
    );
    below.forEach((el) => io.observe(el));

    return () => {
      io.disconnect();
      below.forEach((el) => delete el.dataset.pending);
    };
  }, []);

  return null;
}
