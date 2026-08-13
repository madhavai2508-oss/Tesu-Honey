/**
 * ─────────────────────────────────────────────────────────────
 *  MOTION — sirf "Subtle" tier
 * ─────────────────────────────────────────────────────────────
 *  Numbers yahan random nahi hain — ui-ux-pro-max design-intelligence
 *  skill ke `gsap` domain se aaye hain (real motion database, skill
 *  install karte waqt query kiya tha). "Subtle" tier jaan-bujh ke
 *  chuna — brief khud "calm, crafted, premium" maangta hai, "Standard"
 *  ya "Complex" tier nahi.
 *
 *  Har jagah `prefersReducedMotion()` check hota hai — agar user ne
 *  reduce-motion on kiya hai, to animation ki jagah seedha final state
 *  set ho jaata hai. Yahi pattern jo `product-media.tsx` mein poori
 *  site pe pehle se hai, yahan bhi wahi chalta hai.
 */
export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Scroll pe fade+rise — subtle tier, motion.csv se seedha */
export const REVEAL = {
  from: { opacity: 0, y: 12 },
  duration: 0.35,
  ease: "power1.out",
};

/** Card hover — standard tier (bade product photos ke liye standard theek hai) */
export const CARD_HOVER = {
  y: -4,
  scale: 1.02,
  duration: 0.25,
  ease: "power2.out",
};

/** Hasi ka mouse hai ya nahi — dekho `product-media.tsx` ka wahi tark:
 * `any-hover`/`any-pointer`, kyunki touchscreen laptop pe primary
 * pointer galat bataata hai. */
export function hasMouse(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(any-hover: hover) and (any-pointer: fine)").matches;
}
