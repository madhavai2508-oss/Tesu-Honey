"use client";

import { useCallback, useRef, useState } from "react";

import { Media } from "@/components/media";
import { cn } from "@/lib/utils";

/**
 * Product page ka "bahar–andar" slider.
 *
 * Ek hi jagah pe do photo rakhi hain — neeche box (bahar se kaisa dikhta hai)
 * aur uske upar bottle (andar kya hai). Beech mein ek line hai jise pakad ke
 * daayein-baayein khiska sakte ho; jitna khiskaoge utni doosri photo khulegi.
 *
 * Pehle yahan swipe wala carousel tha (do alag slides). Wo theek tha, par
 * dono cheezein SAATH mein nahi dikh paati thi — user ek photo dekhta, phir
 * doosri, aur khud dimaag mein jodta. Yahan dono ek hi frame mein hain, isi
 * paimane pe, isliye "is pack ke andar ye bottle hai" ek nazar mein samajh
 * aa jaata hai.
 *
 * Chalane ke teen tareeke — teeno zaroori hain:
 *   - mouse se: kahin bhi pakad ke kheencho
 *   - ungli se: handle ko kheencho (photo pe seedha upar-neeche scroll
 *     chalta rahe, isliye poore area pe touch nahi pakadte — dekho
 *     `touch-pan-y` neeche)
 *   - keyboard se: handle pe Tab karke ← → (ya Home / End)
 */

/** Slider ki shuruaati jagah — theek beech mein */
const START = 50;
/** Keyboard se ek baar mein kitna khiske */
const STEP = 4;

export function ProductCompare({
  outside,
  inside,
  alt,
  outsideLabel = "Outside",
  insideLabel = "Inside",
}: {
  /** Box ki photo — neeche wali parat */
  outside: string;
  /** Bottle ki photo — upar wali parat, jo clip hoti hai */
  inside: string;
  alt: string;
  outsideLabel?: string;
  insideLabel?: string;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(START);
  const [dragging, setDragging] = useState(false);

  /** Screen ke x se slider ki jagah (0–100) nikalo */
  const setFromClientX = useCallback((clientX: number) => {
    const el = frameRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    if (rect.width === 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPos(Math.min(100, Math.max(0, pct)));
  }, []);

  const clampStep = (next: number) => Math.min(100, Math.max(0, next));

  // Ek hi photo hai to slider ka koi matlab nahi
  if (!outside || !inside) {
    return (
      <div className="relative aspect-[4/5] w-full">
        <Media
          src={outside || inside}
          alt={alt}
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
        ref={frameRef}
        /* touch-pan-y: ungli se upar-neeche scroll browser ke paas rehta hai,
           daayein-baayein wala gesture hamare paas aata hai. Poora
           `touch-none` kar dete to mobile pe is photo ke upar page scroll
           hi ruk jaata. */
        className={cn(
          "relative aspect-[4/5] w-full touch-pan-y select-none overflow-hidden",
          dragging ? "cursor-grabbing" : "cursor-grab",
        )}
        onPointerDown={(e) => {
          // Photo ka apna drag-ghost na bane
          e.preventDefault();
          e.currentTarget.setPointerCapture(e.pointerId);
          setDragging(true);
          setFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!dragging) return;
          setFromClientX(e.clientX);
        }}
        onPointerUp={(e) => {
          e.currentTarget.releasePointerCapture(e.pointerId);
          setDragging(false);
        }}
        onPointerCancel={() => setDragging(false)}
      >
        {/* ---- Neeche ki parat: box (bahar se) ---- */}
        <Media
          src={outside}
          alt={`${alt} packaging`}
          fill
          priority
          sizes="(min-width: 768px) 50vw, 100vw"
          className="object-contain"
        />

        {/* ---- Upar ki parat: bottle (andar) ----
            Sirf line ke DAAYEIN hissa dikhta hai. `inset(0 0 0 X%)` matlab
            baayein se X% kaat do. */}
        <div
          className="absolute inset-0"
          style={{ clipPath: `inset(0 0 0 ${pos}%)` }}
          aria-hidden
        >
          <Media
            src={inside}
            alt=""
            fill
            sizes="(min-width: 768px) 50vw, 100vw"
            className="object-contain"
          />
        </div>

        {/* ---- Labels ----
            Jo hissa dikh raha hai usi ka label gehra hota hai. Line bilkul
            kinare pahunch jaaye to doosra label halka pad jaata hai. */}
        <span
          className={cn(
            "pointer-events-none absolute bottom-4 left-4 bg-ink/85 px-4 py-1.5",
            "text-body-sm tracking-wide text-paper transition-opacity",
            pos < 12 && "opacity-0",
          )}
        >
          {outsideLabel}
        </span>
        <span
          className={cn(
            "pointer-events-none absolute bottom-4 right-4 bg-ink/85 px-4 py-1.5",
            "text-body-sm tracking-wide text-paper transition-opacity",
            pos > 88 && "opacity-0",
          )}
        >
          {insideLabel}
        </span>

        {/* ---- Beech ki line ---- */}
        <div
          className="pointer-events-none absolute inset-y-0 w-px bg-ink/25"
          style={{ left: `${pos}%` }}
          aria-hidden
        />

        {/* ---- Handle ----
            Ye asli <button> hai, sirf dikhne wali cheez nahi — isse keyboard
            aur screen reader dono ko slider mil jaata hai. */}
        <button
          type="button"
          role="slider"
          aria-label={`${outsideLabel} aur ${insideLabel} ke beech kheencho`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(pos)}
          aria-valuetext={
            pos <= 50
              ? `${Math.round(100 - pos)}% ${outsideLabel}`
              : `${Math.round(pos)}% ${insideLabel}`
          }
          onKeyDown={(e) => {
            if (e.key === "ArrowLeft") {
              e.preventDefault();
              setPos((p) => clampStep(p - STEP));
            }
            if (e.key === "ArrowRight") {
              e.preventDefault();
              setPos((p) => clampStep(p + STEP));
            }
            if (e.key === "Home") {
              e.preventDefault();
              setPos(0);
            }
            if (e.key === "End") {
              e.preventDefault();
              setPos(100);
            }
          }}
          className={cn(
            "absolute top-1/2 flex size-10 -translate-x-1/2 -translate-y-1/2",
            "touch-none items-center justify-center rounded-full",
            "border border-black/10 bg-white backdrop-blur",
            "transition-shadow focus-visible:outline-none focus-visible:ring-2",
            "focus-visible:ring-brand focus-visible:ring-offset-2",
            dragging ? "shadow-md" : "shadow-sm",
          )}
          /* Teer ka rang PAKKA kaala.
             Pehle `currentColor` tha, jo parent se rang leta tha —
             aur nayi site ke product page pe panel ka text cream hai,
             to safed gole pe cream teer bilkul gayab ho jaate the.
             Ab handle apna rang khud tay karta hai. */
          style={{ left: `${pos}%`, color: "#000000" }}
        >
          {/* Do teer — ek baayein, ek daayein */}
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            className="size-5"
            aria-hidden
          >
            <path
              d="M10 8l-4 4 4 4M14 8l4 4-4 4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      </div>

      {/* Ek line ka ishaara — bina iske bahut log line ko chhuenge hi nahi */}
      <p className="text-center text-body-sm opacity-60">
        Drag to see what is inside
      </p>
    </div>
  );
}
