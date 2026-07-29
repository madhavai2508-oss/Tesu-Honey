"use client";

import { useEffect, useRef, useState } from "react";

import { Media } from "@/components/media";
import { cn } from "@/lib/utils";

/**
 * Product ki photo — box se bottle mein badalti hui.
 *
 *  Desktop / laptop (bada screen + mouse)
 *      Box dikhta hai. Hover karte hi bottle aa jaata hai.
 *
 *  Mobile / tab
 *      Scroll ke saath badalta hai. Card jab screen ke neeche hota hai to
 *      poora box, screen ke beech mein aate hi upar aadhi bottle + neeche
 *      aadha box, aur upar pahunchte-pahunchte poori bottle.
 *
 *  Jinhone "reduce motion" on kiya hua hai
 *      Koi animation nahi — seedha bottle.
 *
 *  Agar box ki photo abhi maujood nahi hai
 *      Sirf bottle dikhta hai. Box ki photo aate hi effect apne aap chalu
 *      ho jaayega, code badalne ki zarurat nahi.
 */

type Mode = "pending" | "hover" | "scroll" | "static";

export function ProductMedia({
  box,
  bottle,
  alt,
  sizes,
  priority,
  className,
}: {
  box: string;
  bottle: string;
  alt: string;
  sizes?: string;
  priority?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [mode, setMode] = useState<Mode>("pending");
  const [progress, setProgress] = useState(0);
  const [boxMissing, setBoxMissing] = useState(false);

  // Kaunsa behaviour chalega — ye sirf ek baar, mount ke baad tay hota hai
  useEffect(() => {
    const bigScreenWithMouse = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (min-width: 1024px)",
    ).matches;

    if (bigScreenWithMouse) {
      setMode("hover");
      return;
    }

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    setMode(reduceMotion ? "static" : "scroll");
  }, []);

  // Mobile/tab: scroll ke hisaab se progress
  useEffect(() => {
    if (mode !== "scroll") return;

    const el = ref.current;
    if (!el) return;

    let frame = 0;

    const measure = () => {
      frame = 0;
      const rect = el.getBoundingClientRect();
      const centerY = rect.top + rect.height / 2;

      // centerY == viewport ke neeche  → 0   (poora box)
      // centerY == viewport ke beech   → 0.5 (aadhi bottle, aadha box)
      // centerY == viewport ke upar    → 1   (poori bottle)
      const raw = 1 - centerY / window.innerHeight;
      setProgress(Math.min(1, Math.max(0, raw)));
    };

    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [mode]);

  // Box ki photo hai hi nahi — sirf bottle dikhao
  if (boxMissing) {
    return (
      <div className={cn("relative h-full w-full", className)}>
        <Media
          src={bottle}
          alt={alt}
          fill
          sizes={sizes}
          priority={priority}
          className="object-contain"
        />
      </div>
    );
  }

  return (
    <div ref={ref} className={cn("group relative h-full w-full", className)}>
      {/* Neeche ki parat: box */}
      <Media
        src={box}
        alt={alt}
        fill
        sizes={sizes}
        priority={priority}
        onMissing={() => setBoxMissing(true)}
        className="object-contain"
      />

      {/* Upar ki parat: bottle */}
      <div
        aria-hidden
        className={cn(
          "absolute inset-0",
          mode === "pending" && "opacity-0",
          mode === "hover" &&
            "opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100",
        )}
        style={
          mode === "scroll"
            ? { clipPath: `inset(0 0 ${(1 - progress) * 100}% 0)` }
            : undefined
        }
      >
        <Media src={bottle} alt="" fill sizes={sizes} className="object-contain" />
      </div>
    </div>
  );
}
