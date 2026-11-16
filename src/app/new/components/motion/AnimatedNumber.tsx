"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { prefersReducedMotion } from "../../lib/motion";

/**
 * A number that ticks to its new value instead of jumping.
 *
 * Used for totals: change a quantity and the subtotal and total count
 * over in about half a second, so the eye follows what changed. The
 * server-rendered text is already the final value, and the screen-reader
 * text never animates — only the visible digits do.
 */
export function AnimatedNumber({
  value,
  format,
  className,
}: {
  value: number;
  format: (n: number) => string;
  className?: string;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  const shown = useRef(value);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;

    if (prefersReducedMotion() || shown.current === value) {
      shown.current = value;
      el.textContent = format(value);
      return;
    }

    const state = { n: shown.current };
    const tween = gsap.to(state, {
      n: value,
      duration: 0.55,
      ease: "power2.out",
      onUpdate: () => {
        shown.current = state.n;
        el.textContent = format(Math.round(state.n));
      },
      onComplete: () => {
        shown.current = value;
        el.textContent = format(value);
      },
    });
    return () => {
      tween.kill();
    };
    // `format` is a stable formatter at every call site
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  return (
    <span className={className}>
      <span aria-hidden ref={ref}>
        {format(value)}
      </span>
      <span className="sr-only">{format(value)}</span>
    </span>
  );
}
