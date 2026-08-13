"use client";

import { useRef } from "react";
import { useGSAP } from "@gsap/react";
import gsap from "gsap";
import { RuralScene } from "../illustrations/RuralScene";
import { prefersReducedMotion } from "../lib/motion";
import {
  heroLine1,
  heroLine2,
  heroDescription,
  ctaLabel,
  ctaHref,
} from "../landing-content";

/**
 * ─────────────────────────────────────────────────────────────
 *  HERO — reference screenshot ke hisaab se
 * ─────────────────────────────────────────────────────────────
 *  Do zaroori niyam jo layout tay karte hain:
 *
 *  1. TEXT KABHI ARTWORK KE UPAR NAHI. Illustration full-bleed hai,
 *     par uska baayein ~29% jaan-bujh ke khaali aasman hai (dekho
 *     `RuralScene` ka layout comment) — text theek us khaali hisse
 *     mein baithta hai. Isliye text ko koi alag "column" nahi chahiye
 *     aur artwork poori chaudai le sakta hai.
 *
 *  2. ARTWORK KINARON TAK JAATA HAI — daayein aur neeche. Koi card,
 *     border ya box nahi; background bilkul page jaisa hi hai, isliye
 *     drawing page ka hissa lagti hai, usme rakhi hui tasveer nahi.
 *
 *  Mobile pe composition alag hai (desktop ka chhota roop nahi):
 *  text upar, artwork neeche, aur artwork ko chaudai se bada karke
 *  (140vw) baayein khiskaya jaata hai — warna 390px pe ped/mandir/
 *  gaadi itne chhote ho jaate ki line-work ka koi matlab hi na rehta.
 */
export function RuralHero() {
  const root = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (prefersReducedMotion()) return;
      const text = root.current?.querySelectorAll("[data-hero-el]");
      const art = root.current?.querySelector("[data-hero-art]");
      if (!text?.length || !art) return;

      const tl = gsap.timeline({ defaults: { ease: "power2.out" } });
      // Artwork sirf fade — brief: "har patta animate mat karo"
      tl.from(art, { opacity: 0, duration: 0.9 })
        .from(text, { opacity: 0, y: 10, duration: 0.7, stagger: 0.12 }, 0.15);
    },
    { scope: root },
  );

  return (
    <section
      ref={root}
      /* min-height sirf desktop pe. Mobile pe artwork normal flow
         mein text ke neeche aata hai, isliye height apne aap banti
         hai — pehle yahan har jagah min-height thi aur mobile pe
         CTA aur artwork ke beech ek bada khaali gap chhod deti thi. */
      className="relative w-full overflow-hidden md:min-h-[clamp(560px,calc(100vh-92px),900px)]"
    >
      {/* ---- Hero text ----
          DOM mein PEHLE hai — mobile pe normal flow chalta hai, to
          text upar aur artwork uske neeche aata hai (brief ka mobile
          order). Desktop pe ye absolute ho jaata hai aur artwork ke
          khaali baayein hisse pe baithta hai. */}
      <div className="relative z-10 px-[clamp(18px,3.2vw,44px)] pt-[clamp(24px,7vw,104px)] md:absolute md:inset-x-0 md:top-0">
        <div style={{ maxWidth: "clamp(230px, 25vw, 340px)" }}>
          <h1
            data-hero-el
            className="lowercase"
            style={{
              fontFamily: "var(--dn-font-display)",
              fontWeight: 500,
              fontSize: "clamp(38px, 4.4vw, 66px)",
              lineHeight: 0.98,
              letterSpacing: "-0.01em",
              color: "var(--dn-ink)",
            }}
          >
            {heroLine1}
            <br />
            {/* Asli italic — transform se banaya hua nakli italic nahi */}
            <em style={{ fontStyle: "italic", fontWeight: 500 }}>{heroLine2}</em>
          </h1>

          <p
            data-hero-el
            className="mt-[clamp(12px,1.3vw,20px)]"
            style={{
              fontFamily: "var(--dn-font-display)",
              fontSize: "clamp(13px, 1.06vw, 17px)",
              lineHeight: 1.45,
              color: "var(--dn-ink-muted)",
              maxWidth: "26ch",
            }}
          >
            {heroDescription}
          </p>

          <a
            data-hero-el
            href={ctaHref}
            className="mt-[clamp(18px,2.2vw,32px)] inline-block lowercase transition-[transform,background-color] duration-200 ease-out hover:-translate-y-px"
            style={{
              fontFamily: "var(--dn-font-display)",
              fontSize: "clamp(12px, 0.95vw, 15px)",
              background: "var(--dn-button)",
              color: "var(--dn-button-text)",
              borderRadius: 3,
              padding: "clamp(9px,0.85vw,13px) clamp(17px,1.5vw,24px)",
            }}
          >
            {ctaLabel}
          </a>
        </div>
      </div>

      {/* ---- Artwork ----
          Desktop: absolute, neeche anchored, poori chaudai — kinaron
          tak jaata hai, koi card/border nahi.
          Mobile: normal flow mein text ke NEECHE, thoda bada aur
          baayein khiska hua taaki ped/mandir/gaadi frame mein rahein.
          Shift 34vw hai (52vw nahi) — 52 pe chalti hui aurat baayein
          kinare se bilkul bahar nikal jaati thi. */}
      <div
        data-hero-art
        aria-hidden
        className="pointer-events-none mt-[clamp(18px,5vw,0px)] md:absolute md:inset-x-0 md:bottom-0 md:mt-0"
        style={{ lineHeight: 0 }}
      >
        <div className="hidden md:block">
          <RuralScene className="h-auto w-full" />
        </div>
        <div className="md:hidden" style={{ width: "150vw", marginLeft: "-34vw" }}>
          <RuralScene className="h-auto w-full" />
        </div>
      </div>
    </section>
  );
}
