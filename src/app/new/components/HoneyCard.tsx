"use client";

import { ProductMedia } from "@/components/product-media";
import type { Honey } from "../honeys";

/**
 * Ek honey card — patli outline, transparent background (page ka
 * parchment andar se dikhta hai), aur andar:
 *
 *    [ botanical + jar ]   ← upar ka ~58%
 *    PRODUCT NAME
 *    do line ki description
 *    explore →
 *
 * Layering (brief ke hisaab se): botanical PEECHE, jar UPAR. Isliye
 * paudha aisa lagta hai jaise jar ke peeche se ug raha ho, bagal mein
 * chipkaya hua icon jaisa nahi.
 *
 * Jar ka naap sab cards mein ek jaisa rakha hai — fixed height wala
 * wrapper + `object-contain`, taaki alag-alag photo dimensions se
 * cards mein jar chhota-bada na dikhe.
 *
 * Hover bahut halka: 2px upar aur border thoda gehra. Koi scale,
 * shadow ya rang nahi.
 */
export function HoneyCard({
  honey,
  priority = false,
}: {
  honey: Honey;
  /** Pehle card pe true — hero SVG hai (img nahi), isliye Next isi
   *  box image ko LCP element maanta hai. `priority` se ye preload
   *  hoti hai aur LCP behtar hota hai. */
  priority?: boolean;
}) {
  return (
    <a
      href={honey.href}
      className="group flex flex-col rounded-[6px] p-[14px] transition-[transform,border-color] duration-200 ease-out hover:-translate-y-[2px]"
      style={{
        border: "1px solid var(--dn-border)",
        background: "transparent",
        fontFamily: "var(--dn-font-display)",
      }}
    >
      {/* ---- Visual — card ka sabse bada hissa ----
          Sirf product. Botanical SVG yahan se hata diya (user ki
          request) — ab poori jagah box/bottle ko milti hai, isliye
          product bada aur saaf dikhta hai.
          (`BotanicalIllustration` component delete nahi kiya, wo
          abhi bhi maujood hai agar kabhi wapas chahiye ho.)

          `ProductMedia` REUSE kiya hai — wahi component jo purani live
          site ke shop grid pe hai, isliye yahan bhi bilkul wahi
          box→bottle behaviour milta hai:
            mouse        → box dikhta hai, hover pe bottle
            touch + khadi→ scroll ke saath bottle khulti hai
            touch + chaudi→ sirf box
          Wo `prefers-reduced-motion` bhi sambhalta hai, aur hover ko
          ASLI pointer events se chalata hai (Tailwind ke `group-hover:`
          se nahi — wo Tailwind v4 mein `@media (hover:hover)` ke peeche
          band ho jaata hai aur touchscreen laptop pe chup-chaap mar
          jaata hai). Dobara likhne ki koi wajah nahi thi. */}
      <div className="relative h-[clamp(160px,16vw,200px)] w-full">
        <ProductMedia
          box={honey.box}
          bottle={honey.image}
          alt={honey.name}
          priority={priority}
          sizes="(min-width: 1024px) 22vw, (min-width: 640px) 44vw, 80vw"
        />
      </div>

      {/* ---- Text ---- */}
      <h3
        className="mt-3 uppercase"
        style={{
          fontSize: "clamp(11px, 0.88vw, 13px)",
          fontWeight: 600,
          letterSpacing: "0.01em",
          color: "var(--dn-ink)",
        }}
      >
        {honey.name}
      </h3>

      <p
        className="mt-1.5"
        style={{
          fontSize: "clamp(10.5px, 0.82vw, 12px)",
          lineHeight: 1.5,
          color: "var(--dn-ink-muted)",
          /* Do line ki jagah hamesha ghere — chahe text chhota ho.
             Isse chaaron cards ke "explore" ek hi line pe rehte hain. */
          minHeight: "3em",
        }}
      >
        {honey.description}
      </p>

      <span
        className="mt-auto inline-flex items-center gap-1 pt-3"
        style={{ fontSize: "clamp(10.5px, 0.82vw, 12px)", color: "var(--dn-ink)" }}
      >
        <span className="border-b border-current pb-px leading-none">explore</span>
        <span
          aria-hidden
          className="transition-transform duration-200 ease-out group-hover:translate-x-[3px]"
        >
          →
        </span>
      </span>
    </a>
  );
}
