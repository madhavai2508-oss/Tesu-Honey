"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { HeroScene } from "../illustrations";
import { prefersReducedMotion } from "../lib/motion";

if (typeof window !== "undefined") {
  gsap.registerPlugin(ScrollTrigger);
}

/**
 * ─────────────────────────────────────────────────────────────
 *  HERO — brief ke 3 saaf niyam
 * ─────────────────────────────────────────────────────────────
 *  1. Text-left/image-right ka "generic template" nahi — 30/70 split
 *     jaan-bujh kar ASYMMETRIC hai, aur artwork apne column ki seema
 *     todkar upar-daayin taraf thoda bleed karta hai (negative margin)
 *     — isliye "page ke andar rakha hua" nahi, "page ka hissa" lagta hai.
 *  2. Mobile desktop ka chhota version NAHI hai — poora alag stack:
 *     nav (Nav.tsx mein already) → headline → poori-chaudi artwork → CTA.
 *  3. Artwork par bhaari text overlay nahi (dono breakpoints pe) —
 *     text aur art ke apne-apne saaf zone hain.
 *
 *  ENTRANCE: art pehle halka fade karta hai, phir type block ke 4
 *  hisse (eyebrow/headline/line/CTA) ek chhote stagger se upar uthte
 *  hain — "Subtle" tier (dekho `lib/motion.ts`). Load pe hi chalta hai,
 *  scroll trigger ki zaroorat nahi (hero shuru mein hi viewport mein hai).
 */
export function Hero() {
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const art = rootRef.current?.querySelector("[data-hero-art]");
      const typeItems = rootRef.current?.querySelectorAll("[data-hero-type] > *");
      if (!art || !typeItems?.length) return;

      const tl = gsap.timeline({ defaults: { ease: "power1.out" } });
      tl.from(art, { opacity: 0, duration: 0.5 }).from(
        typeItems,
        { opacity: 0, y: 12, duration: 0.35, stagger: 0.09 },
        "-=0.25",
      );

      // Restrained parallax — ART LAYER PAR HI, text pe kabhi nahi (yahi
      // niyam design-intelligence skill ke motion notes mein bhi hai:
      // parallax reading comfort kharab karta hai aur kabhi-kabhi motion
      // sickness tak deta hai). yPercent ka range chhota (10) rakha —
      // "restrained" ka matlab hai foreground/background kabhi visibly
      // desync na ho.
      gsap.to(art, {
        yPercent: 10,
        ease: "none",
        scrollTrigger: { trigger: rootRef.current, scrub: true },
      });
    },
    { scope: rootRef },
  );

  return (
    <section
      id="top"
      ref={rootRef}
      className="overflow-hidden"
      style={{ paddingTop: "clamp(2rem, 1.5rem + 2vw, 3.5rem)" }}
    >
      <div
        className="mx-auto grid grid-cols-1 items-center gap-10 md:grid-cols-[34%_1fr] md:gap-4"
        style={{ maxWidth: "var(--dn-page-max)", padding: "0 var(--dn-page-pad)" }}
      >
        {/* ---- Type block ----
            `min-w-0` zaroori hai: grid item ka default `min-width: auto`
            hota hai, jo content ke MIN-CONTENT size se kam shrink nahi
            hone deta. 63px wali wonky italic headline ka min-content
            width 390px se zyada nikla — bina is fix ke poora page
            mobile pe horizontally overflow kar raha tha, text kategi
            hui dikh rahi thi wrap hone ke bajaye. */}
        <div className="order-2 min-w-0 md:order-1" data-hero-type>
          <p
            className="text-[var(--dn-text-eyebrow)] uppercase tracking-[0.3em] opacity-70"
            style={{ fontFamily: "var(--dn-font-body)" }}
          >
            Dihat · Rooted in Rural India
          </p>
          <h1
            className="mt-4"
            style={{
              fontFamily: "var(--dn-font-display)",
              fontStyle: "italic",
              fontSize: "var(--dn-text-hero)",
              lineHeight: 1.02,
              fontVariationSettings: '"WONK" 1, "opsz" 144, "SOFT" 0',
            }}
          >
            Honey, the way the forest made it
          </h1>
          <p
            className="mt-6 max-w-sm"
            style={{ fontFamily: "var(--dn-font-body)", fontSize: "var(--dn-text-body-lg)", opacity: 0.85 }}
          >
            Raw, single-origin honey sourced straight from rural beekeepers —
            Tulsi, Acacia, Multiflora, Barseem.
          </p>
          <a
            href="#our-honeys"
            className="mt-9 inline-flex items-center rounded-full px-7 py-3.5 text-sm font-medium"
            style={{ fontFamily: "var(--dn-font-body)", background: "var(--dn-ink)", color: "var(--dn-bg)" }}
          >
            Explore the honey
          </a>
        </div>

        {/* ---- Artwork ----
            Apne column se thoda bada aur upar-daayin bleed karta hai —
            desktop pe hi (negative margin mobile pe 0). `pointer-events-none`
            kyunki illustration decorative hai, click zaroorat nahi. */}
        <div
          className="order-1 min-w-0 md:order-2 md:-mr-[6%] md:-mt-[4%] md:-ml-[2%]"
          data-hero-art
        >
          <HeroScene className="w-full" />
        </div>
      </div>
    </section>
  );
}
