"use client";

import Image from "next/image";
import gsap from "gsap";
import { varieties } from "../varieties";
import { CARD_HOVER, prefersReducedMotion } from "../lib/motion";

/**
 * Chaar variety, chaar apne accent-color panel — safed marketplace grid
 * nahi. Botanical motif panel ke peeche bada aur kinaare pe crop hota
 * hai, bottle uske upar off-center baithti hai. Grid staggered hai
 * (alternate panel neeche khiske) — 4-up rigid row nahi.
 *
 * Hover GSAP se hai, Tailwind `group-hover:` se NAHI — isi session mein
 * pehle pakda tha ki Tailwind v4 har `group-hover:` ko
 * `@media (hover:hover)` mein lapet deta hai, jo sirf MUKHYA pointer
 * dekhti hai. Touchscreen laptop pe mukhya pointer touch mana jaata
 * hai, mouse laga hone ke bawajood — us se hover chup-chaap mar jaata.
 * Yahi wajah thi `product-media.tsx` ke hover bug ki bhi. Ab dono jagah
 * asli pointer events se chalta hai.
 */
export function VarietyShowcase() {
  const onEnter = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse" || prefersReducedMotion()) return;
    const img = e.currentTarget.querySelector("img");
    if (img) gsap.to(img, CARD_HOVER);
  };
  const onLeave = (e: React.PointerEvent<HTMLElement>) => {
    if (e.pointerType !== "mouse") return;
    const img = e.currentTarget.querySelector("img");
    if (img) gsap.to(img, { y: 0, scale: 1, duration: 0.25, ease: "power2.out" });
  };

  return (
    <section id="honeys" style={{ padding: "var(--dn-space-section) var(--dn-page-pad)" }}>
      <div className="mx-auto" style={{ maxWidth: "var(--dn-page-max)" }}>
        <p
          className="text-[var(--dn-text-eyebrow)] uppercase tracking-[0.3em] opacity-70"
          style={{ fontFamily: "var(--dn-font-body)" }}
        >
          Our Honeys
        </p>
        <h2
          className="mt-3 max-w-xl"
          style={{
            fontFamily: "var(--dn-font-display)",
            fontStyle: "italic",
            fontSize: "var(--dn-text-h1)",
            fontVariationSettings: '"WONK" 1, "opsz" 90, "SOFT" 0',
          }}
        >
          Four forests, four honeys
        </h2>

        <div className="mt-16 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {varieties.map((v, i) => {
            const Botanical = v.botanical;
            const light = v.textOn === "light";
            return (
              <a
                key={v.slug}
                href={`/new/shop/${v.slug}`}
                onPointerEnter={onEnter}
                onPointerLeave={onLeave}
                className="relative flex flex-col overflow-hidden rounded-[10px]"
                style={{
                  background: v.accent,
                  color: light ? "var(--dn-bg)" : "var(--dn-ink)",
                  // Stagger — har doosra panel thoda neeche, rigid 4-up
                  // row jaisa nahi lagta
                  marginTop: i % 2 === 1 ? "clamp(0px, 2vw, 2.5rem)" : 0,
                }}
              >
                {/* Botanical — bada, panel ke kinare pe crop, bottle ke peeche */}
                <div
                  className="pointer-events-none absolute -right-10 -top-6 h-[80%] w-[80%] opacity-[0.22]"
                  aria-hidden
                >
                  <Botanical color={light ? "var(--dn-bg)" : "var(--dn-ink)"} />
                </div>

                <div className="relative aspect-[4/5] w-[86%] self-end">
                  <Image
                    src={v.bottle}
                    alt={`${v.name} honey`}
                    fill
                    sizes="(min-width: 1024px) 22vw, (min-width: 640px) 40vw, 80vw"
                    className="object-contain drop-shadow-[0_18px_24px_rgba(0,0,0,0.18)]"
                  />
                </div>

                <div className="relative px-6 pb-7 pt-2">
                  <h3
                    style={{
                      fontFamily: "var(--dn-font-display)",
                      fontStyle: "italic",
                      fontSize: "var(--dn-text-statement)",
                      fontVariationSettings: '"WONK" 0, "opsz" 40, "SOFT" 20',
                    }}
                  >
                    {v.name}
                  </h3>
                  <p
                    className="mt-2 text-sm opacity-85"
                    style={{ fontFamily: "var(--dn-font-body)" }}
                  >
                    {v.line}
                  </p>
                  <span
                    className="mt-4 inline-block text-sm font-medium underline decoration-1 underline-offset-4"
                    style={{ fontFamily: "var(--dn-font-body)" }}
                  >
                    Explore →
                  </span>
                </div>
              </a>
            );
          })}
        </div>
      </div>
    </section>
  );
}
