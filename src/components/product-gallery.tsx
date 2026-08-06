"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { Media } from "@/components/media";
import { cn } from "@/lib/utils";

export type GallerySlide = {
  src: string;
  alt: string;
  /** Thumbnail ke neeche ka label — "Outside" / "Inside" */
  label: string;
};

/**
 * Product page ka image slider.
 *
 * Do photo hoti hain: box (bahar se) aur bottle (andar kya hai). Pehle dono
 * ek ke neeche ek thi — user ko scroll karna padta tha aur mobile pe aadhi
 * screen sirf photos kha jaati thi. Ab ek jagah pe slide hoti hain.
 *
 * Kaise chalti hai:
 *   - mobile pe ungli se swipe (native scroll-snap — koi library nahi)
 *   - desktop pe teer wale buttons, ya thumbnails
 *   - keyboard se ← → (accessibility ke liye)
 *
 * Scroll-snap isliye chuna kyunki wo browser ka apna hai: momentum, rubber-band
 * aur touch ka feel sab native milta hai. JS se banane pe wo kabhi utna
 * smooth nahi hota, aur bundle bhi bhaari ho jaata hai.
 */
export function ProductGallery({ slides }: { slides: GallerySlide[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  /** Kis slide pe hain — scroll position se nikalte hain, state se nahi */
  const syncActive = useCallback(() => {
    const el = trackRef.current;
    if (!el) return;
    const index = Math.round(el.scrollLeft / el.clientWidth);
    setActive(Math.min(Math.max(index, 0), slides.length - 1));
  }, [slides.length]);

  useEffect(() => {
    const el = trackRef.current;
    if (!el) return;

    let frame = 0;
    const onScroll = () => {
      // Har scroll event pe state badalna mahanga hai — ek frame mein ek baar
      if (!frame) frame = requestAnimationFrame(() => {
        frame = 0;
        syncActive();
      });
    };

    el.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      el.removeEventListener("scroll", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [syncActive]);

  const goTo = useCallback((index: number) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: index * el.clientWidth, behavior: "smooth" });
  }, []);

  const prev = () => goTo(Math.max(active - 1, 0));
  const next = () => goTo(Math.min(active + 1, slides.length - 1));

  // Ek hi photo hai to slider ka koi matlab nahi
  if (slides.length === 1) {
    return (
      <div className="relative aspect-[4/5] w-full">
        <Media
          src={slides[0].src}
          alt={slides[0].alt}
          fill
          priority
          sizes="(min-width: 768px) 50vw, 100vw"
          className="object-contain"
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4">
      <div
        className="group relative"
        role="region"
        aria-roledescription="carousel"
        aria-label="Product photos"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") { e.preventDefault(); prev(); }
          if (e.key === "ArrowRight") { e.preventDefault(); next(); }
        }}
        tabIndex={0}
      >
        {/* ---- Slides ----
            snap-x + overflow-x-auto = browser ka apna swipe. scrollbar
            chhupi hui hai (globals.css mein .no-scrollbar). */}
        <div
          ref={trackRef}
          className="no-scrollbar flex w-full snap-x snap-mandatory overflow-x-auto scroll-smooth"
        >
          {slides.map((slide, i) => (
            <div
              key={slide.src || i}
              className="relative aspect-[4/5] w-full shrink-0 snap-center"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${slides.length}: ${slide.label}`}
            >
              <Media
                src={slide.src}
                alt={slide.alt}
                fill
                // Pehli photo hi LCP hoti hai — usi ko priority
                priority={i === 0}
                sizes="(min-width: 768px) 50vw, 100vw"
                className="object-contain"
              />
            </div>
          ))}
        </div>

        {/* ---- Teer ----
            Desktop pe hi. Mobile pe swipe zyada natural hai aur teer photo
            ke upar jagah khaate hain. */}
        <ArrowButton side="left" onClick={prev} disabled={active === 0} />
        <ArrowButton side="right" onClick={next} disabled={active === slides.length - 1} />

        {/* ---- Dots — sirf mobile pe, jahan thumbnails nahi dikhte ---- */}
        <div className="mt-4 flex justify-center gap-2 md:hidden">
          {slides.map((slide, i) => (
            <button
              key={slide.src || i}
              type="button"
              aria-label={`Show ${slide.label}`}
              aria-current={i === active}
              onClick={() => goTo(i)}
              className={cn(
                "h-1.5 rounded-full transition-all",
                i === active ? "w-6 bg-ink" : "w-1.5 bg-ink/25",
              )}
            />
          ))}
        </div>
      </div>

      {/* ---- Thumbnails — desktop pe ----
          Label ke saath, taaki user ko pehle se pata ho ki kya dikhega. */}
      <div className="hidden gap-3 md:flex">
        {slides.map((slide, i) => (
          <button
            key={slide.src || i}
            type="button"
            onClick={() => goTo(i)}
            aria-current={i === active}
            className={cn(
              "group/thumb flex-1 rounded-[6.8px] border p-2 transition-colors",
              i === active
                ? "border-brand"
                : "border-black/10 hover:border-black/30",
            )}
          >
            <div className="relative aspect-square w-full">
              <Media
                src={slide.src}
                alt=""
                fill
                sizes="120px"
                className="object-contain"
              />
            </div>
            <span
              className={cn(
                "mt-1.5 block text-body-sm transition-opacity",
                i === active ? "opacity-100" : "opacity-50",
              )}
            >
              {slide.label}
            </span>
          </button>
        ))}
      </div>
    </div>
  );
}

function ArrowButton({
  side,
  onClick,
  disabled,
}: {
  side: "left" | "right";
  onClick: () => void;
  disabled: boolean;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={side === "left" ? "Previous photo" : "Next photo"}
      className={cn(
        "absolute top-1/2 hidden size-10 -translate-y-1/2 items-center justify-center",
        "rounded-full border border-black/10 bg-paper/90 backdrop-blur transition-all md:flex",
        // Hover pe hi dikhte hain — photo saaf rahe
        "opacity-0 group-hover:opacity-100 focus-visible:opacity-100",
        "disabled:pointer-events-none disabled:opacity-0",
        side === "left" ? "left-2" : "right-2",
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className={cn("size-5", side === "left" && "rotate-180")}
        aria-hidden
      >
        <path d="M9 6l6 6-6 6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </button>
  );
}
