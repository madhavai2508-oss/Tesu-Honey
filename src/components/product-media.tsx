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
  /** User ne abhi tak scroll kiya hai ya nahi — isse pehle poora box dikhta hai */
  const [started, setStarted] = useState(false);
  /** Pehli scroll pe jhatka na lage, uske liye chhoti si transition */
  const [smoothing, setSmoothing] = useState(false);

  // Kaunsa behaviour chalega — ye sirf ek baar, mount ke baad tay hota hai.
  // matchMedia server pe hota hi nahi, isliye ye mount ke baad hi ho sakta hai.
  useEffect(() => {
    const bigScreenWithMouse = window.matchMedia(
      "(hover: hover) and (pointer: fine) and (min-width: 1024px)",
    ).matches;

    const reduceMotion = window.matchMedia(
      "(prefers-reduced-motion: reduce)",
    ).matches;

    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only API; mount pe ek hi baar
    setMode(
      bigScreenWithMouse ? "hover" : reduceMotion ? "static" : "scroll",
    );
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
      const vh = window.innerHeight;
      const centerY = rect.top + rect.height / 2;

      // Poora effect screen ke NEECHE waale aadhe hisse mein hi hota hai,
      // aur beech tak pahunchte-pahunchte khatam ho jaata hai:
      //
      //   card ka center screen ke bilkul neeche  → 0    (poora box)
      //   neeche ke aadhe hisse ke beech mein     → 0.5  (aadhi bottle)
      //   card ka center screen ke beech mein     → 1    (poori bottle)
      //   uske upar                               → 1    (bottle hi rehti hai)
      //
      // Isi wajah se neeche `vh / 2` se divide kiya hai — pehle poori vh se
      // hota tha, tab effect upar ke aadhe hisse tak khinchta rehta tha.
      const raw = (vh - centerY) / (vh / 2);
      setProgress(Math.min(1, Math.max(0, raw)));
    };

    const onScroll = () => {
      // Pehli scroll pe hi effect shuru hota hai.
      // Mount pe measure() JAAN-BUJH KE nahi chalate: shop page khulte hi
      // pehla card viewport ke ~70% pe hota hai, to progress turant ~0.3
      // aa jaata aur aadha-adhoora bottle pehle se hi dikhta — wahi glitch
      // lagta tha. Ab page khulne pe hamesha poora box dikhta hai.
      if (!started) {
        setStarted(true);
        // Pehli baar catch-up karte waqt jhatka na lage, iske liye thodi der
        // ke liye clip-path pe transition lagti hai. Uske baad hat jaati hai,
        // taaki aage ka scroll bilkul 1:1 rahe.
        setSmoothing(true);
        window.setTimeout(() => setSmoothing(false), 400);
      }
      if (!frame) frame = requestAnimationFrame(measure);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [mode, started]);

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
          smoothing && "transition-[clip-path] duration-400 ease-out",
        )}
        style={
          mode === "scroll"
            ? {
                // scroll shuru hone se pehle progress 0 hi rehta hai → poora box
                clipPath: `inset(0 0 ${(1 - progress) * 100}% 0)`,
              }
            : undefined
        }
      >
        <Media src={bottle} alt="" fill sizes={sizes} className="object-contain" />
      </div>
    </div>
  );
}
