"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { prefersReducedMotion } from "../../lib/motion";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

/**
 * A figure that counts up from 0 the first time it scrolls into view.
 *
 * The server-rendered text is the final value, and the screen-reader copy
 * never animates, so without JavaScript, or with reduced motion, the page
 * simply shows the number. A 0 has nothing to count to and is left alone.
 * The trigger plays once and does not use `once: true`: that option kills
 * the tween when the section's end scrolls past, freezing a fast scroller
 * on "0".
 */
export function CountUp({
  to,
  suffix = "",
  prefix = "",
}: {
  to: number;
  suffix?: string;
  prefix?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el || to === 0 || prefersReducedMotion()) return;

      const show = (n: number) => `${prefix}${n.toLocaleString("en-IN")}${suffix}`;
      const state = { n: 0 };
      el.textContent = show(0);
      gsap.to(state, {
        n: to,
        duration: 1.6,
        ease: "power2.out",
        onUpdate: () => {
          el.textContent = show(Math.round(state.n));
        },
        onComplete: () => {
          el.textContent = show(to);
        },
        scrollTrigger: { trigger: el, start: "top 92%", toggleActions: "play none none none" },
      });

      return () => {
        el.textContent = show(to);
      };
    },
    { scope: ref, dependencies: [to, suffix, prefix] },
  );

  const final = `${prefix}${to.toLocaleString("en-IN")}${suffix}`;
  return (
    <>
      <span aria-hidden ref={ref}>
        {final}
      </span>
      <span className="sr-only">{final}</span>
    </>
  );
}
