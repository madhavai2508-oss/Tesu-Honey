"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { REVEAL, prefersReducedMotion } from "../lib/motion";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

/**
 * Section viewport mein aate hi halka fade+rise — ek hi baar, wapas
 * scroll karne pe dobara nahi (`toggleActions: play none none reverse`
 * — design-intelligence skill ke apne motion notes: isse baar-baar
 * trigger nahi hota jab user upar-neeche scroll karta hai).
 *
 * Reduce-motion ho to seedha final state — koi tween nahi banta.
 */
export function Reveal({
  children,
  className,
  y,
}: {
  children: React.ReactNode;
  className?: string;
  /** Bada content (poora section) thoda kam uthe — chhota content zyada */
  y?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!ref.current || prefersReducedMotion()) return;
      gsap.from(ref.current, {
        opacity: 0,
        y: y ?? REVEAL.from.y,
        duration: REVEAL.duration,
        ease: REVEAL.ease,
        scrollTrigger: {
          trigger: ref.current,
          start: "top 88%",
          toggleActions: "play none none reverse",
        },
      });
    },
    { scope: ref },
  );

  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
