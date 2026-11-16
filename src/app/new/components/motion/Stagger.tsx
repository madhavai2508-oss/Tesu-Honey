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
 * Children come in one after another as the group scrolls into view.
 *
 * One orchestrated entrance per group — not an effect on every element.
 * `selector` picks what moves (default: direct children); the group
 * plays once and stays put. (No `once: true` on the trigger: GSAP's `once`
 * kills the animation when the section's end scrolls past, which freezes a
 * fast scroller's list in its hidden state. The default already plays one
 * time and never reverses.) Reduced motion: no tween, content just shows.
 *
 * Elements are hidden by the tween itself (`gsap.from`), so with
 * JavaScript off, or before it loads, everything is simply visible.
 */
export function Stagger({
  children,
  className,
  selector,
  y = 22,
  gap = 0.07,
  start = "top 88%",
  as: Tag = "div",
}: {
  children: React.ReactNode;
  className?: string;
  /** CSS selector inside the group. Default: its direct children. */
  selector?: string;
  y?: number;
  /** Seconds between items. Keep ≤ 0.1 or long lists feel slow. */
  gap?: number;
  start?: string;
  as?: "div" | "ul" | "ol" | "section";
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root || prefersReducedMotion()) return;

      const items = selector ? root.querySelectorAll(selector) : root.children;
      if (!items.length) return;

      gsap.from(items, {
        opacity: 0,
        y,
        duration: 0.6,
        stagger: { each: gap, from: "start" },
        ease: "power3.out",
        clearProps: "transform,opacity",
        scrollTrigger: { trigger: root, start },
      });
    },
    { scope: ref },
  );

  const Component = Tag as React.ElementType;
  return (
    <Component ref={ref} className={className}>
      {children}
    </Component>
  );
}
