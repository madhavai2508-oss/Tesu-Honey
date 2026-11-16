"use client";

import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger, SplitText);
}

/**
 * ─────────────────────────────────────────────────────────────
 *  GIFTING MOTION — the page's choreography
 * ─────────────────────────────────────────────────────────────
 *  Four things, each reached as the visitor reaches it:
 *
 *   1. HEADLINES. Each one rises line by line out of a mask, then its
 *      eyebrow settles and the olive rule draws itself. (`SplitText`
 *      with `autoSplit`, so the lines are re-measured after the web
 *      font arrives and on resize, and the original text is restored on
 *      cleanup so a screen reader hears one heading.)
 *   2. THE MEMORY LINE. Received → Opened → Consumed → Forgotten
 *      arrives word by word, and the last word then fades back: the
 *      point of the line is that the gift is forgotten, and the page
 *      shows it.
 *   3. PICTURES. The photographs inside the experience frames drift a
 *      few percent against the scroll — depth, not decoration.
 *   4. PROCESS STEPS. The numbers pop in one after another.
 *
 *  NO `once: true` ANYWHERE. GSAP's `once` kills the trigger — and the
 *  animation it drives — the moment the section's END passes. Scroll
 *  quickly (a flick, or the header's anchor links) and the animation is
 *  killed in its hidden starting state: a headline that never appears.
 *  The default (`play none none none`) already plays exactly once and
 *  never reverses, and the trigger stays alive until cleanup.
 *
 *  The cards, pairs and everything else keep the plain staggered reveal
 *  of `StoryMotion` (CSS). Reduced motion: none of this runs and the page
 *  is simply static. Content is never hidden by default — the tweens hide
 *  an element only at the moment they start.
 * ─────────────────────────────────────────────────────────────
 */
export function GiftingMotion() {
  useGSAP(() => {
    const mm = gsap.matchMedia();

    mm.add("(prefers-reduced-motion: no-preference)", () => {
      const root = document.querySelector<HTMLElement>(".dg");
      if (!root) return;

      /* 1 ── headlines ─────────────────────────────────────── */
      root.querySelectorAll<HTMLElement>(".dg-h1, .dg-h2").forEach((heading) => {
        const hero = heading.classList.contains("dg-h1");
        const group = heading.parentElement;
        const eyebrow = group?.querySelector<HTMLElement>(".dg-eyebrow");
        const rule = group?.querySelector<HTMLElement>(".dg-rule");

        SplitText.create(heading, {
          type: "lines",
          mask: "lines",
          autoSplit: true,
          onSplit(self) {
            const tl = gsap.timeline({
              ...(hero
                ? {}
                : { scrollTrigger: { trigger: heading, start: "top 86%" } }),
            });
            if (eyebrow) {
              tl.from(eyebrow, { opacity: 0, y: 10, duration: 0.5, ease: "power2.out" }, 0);
            }
            tl.from(
              self.lines,
              { yPercent: 108, duration: 0.95, ease: "power4.out", stagger: 0.1 },
              0.05,
            );
            if (rule) {
              tl.from(
                rule,
                { scaleX: 0, transformOrigin: "left center", duration: 0.7, ease: "power3.out" },
                "-=0.35",
              );
            }
            return tl;
          },
        });
      });

      /* 2 ── the memory line ───────────────────────────────── */
      const memory = root.querySelector<HTMLElement>(".dg-memory");
      if (memory) {
        const items = memory.querySelectorAll("li");
        const last = memory.querySelector<HTMLElement>("li:last-child .dg-memory__label");
        const tl = gsap.timeline({
          scrollTrigger: { trigger: memory, start: "top 82%" },
        });
        tl.from(items, { opacity: 0, y: 14, duration: 0.55, ease: "power2.out", stagger: 0.32 });
        if (last) tl.to(last, { opacity: 0.45, duration: 1.1, ease: "power1.inOut" }, "+=0.2");
      }

      /* 3 ── pictures drift against the scroll ─────────────── */
      root.querySelectorAll<HTMLElement>(".dg-moment__frame").forEach((frame) => {
        const pics = frame.querySelectorAll<HTMLElement>(".dg-cover");
        if (!pics.length) return;
        gsap.fromTo(
          pics,
          { yPercent: -5, scale: 1.12 },
          {
            yPercent: 5,
            ease: "none",
            scrollTrigger: { trigger: frame, start: "top bottom", end: "bottom top", scrub: 0.6 },
          },
        );
      });

      /* 4 ── process steps ─────────────────────────────────── */
      const steps = root.querySelectorAll<HTMLElement>(".dg-process__n");
      if (steps.length) {
        gsap.from(steps, {
          scale: 0.4,
          opacity: 0,
          duration: 0.6,
          ease: "back.out(2.4)",
          stagger: 0.18,
          scrollTrigger: { trigger: steps[0], start: "top 88%" },
        });
      }
    });

    return () => mm.revert();
  });

  return null;
}
