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

/* ─────────────────────────────────────────────────────────────
   SHOP MOTION — motion that answers an action
   ─────────────────────────────────────────────────────────────
   Used by the shop (add to cart, cart changes, checkout). Each of these
   happens BECAUSE the buyer did something, and shows what changed:
   the jar travels to the bag, the bag counts it, the total ticks over.
   Nothing here plays on its own.
   ───────────────────────────────────────────────────────────── */
import gsap from "gsap";

/**
 * Where a jar should fly: the header's bag icon (`data-cart-target`) while it
 * is on screen, otherwise the floating cart pill (`data-cart-pill`), which
 * takes over once the header has scrolled away.
 */
function cartTarget(): HTMLElement | null {
  if (typeof document === "undefined") return null;
  const icon = document.querySelector<HTMLElement>("[data-cart-target]");
  if (icon) {
    const r = icon.getBoundingClientRect();
    if (r.width > 0 && r.top >= 0 && r.bottom <= window.innerHeight) return icon;
  }
  return document.querySelector<HTMLElement>("[data-cart-pill]") ?? icon;
}

/** A short pop on the cart icon (or pill) so the new count is noticed. */
export function bumpCart(): void {
  const target = cartTarget();
  if (!target || prefersReducedMotion()) return;
  gsap.fromTo(
    target,
    { scale: 1 },
    { scale: 1.28, duration: 0.14, yoyo: true, repeat: 1, ease: "power2.out", overwrite: true },
  );
}

/**
 * Sends a copy of `source` (the jar photo) in an arc to the cart icon,
 * then bumps the icon. With reduced motion, or no icon on screen, it does
 * nothing at all — the "Added" button state already confirms the action.
 */
export function flyToCart(source: Element | null): void {
  const target = cartTarget();
  if (!source || !target || prefersReducedMotion()) return;

  const s = source.getBoundingClientRect();
  const t = target.getBoundingClientRect();
  // Icon scrolled off-screen or hidden: nothing to fly to
  if (s.width === 0 || t.width === 0 || t.bottom < 0 || t.top > window.innerHeight) return;

  const clone = source.cloneNode(true) as HTMLElement;
  clone.removeAttribute("id");
  clone.setAttribute("aria-hidden", "true");
  Object.assign(clone.style, {
    position: "fixed",
    left: `${s.left}px`,
    top: `${s.top}px`,
    width: `${s.width}px`,
    height: `${s.height}px`,
    margin: "0",
    zIndex: "9999",
    pointerEvents: "none",
    objectFit: "contain",
    willChange: "transform, opacity",
  });
  document.body.appendChild(clone);

  const dx = t.left + t.width / 2 - (s.left + s.width / 2);
  const dy = t.top + t.height / 2 - (s.top + s.height / 2);

  const tl = gsap.timeline({
    onComplete: () => {
      clone.remove();
      bumpCart();
    },
  });
  // x eases in and out, y rises first then falls: together an arc
  tl.to(clone, { x: dx, duration: 0.75, ease: "power1.inOut" }, 0)
    .to(
      clone,
      {
        keyframes: [
          { y: -70, duration: 0.28, ease: "power2.out" },
          { y: dy, duration: 0.47, ease: "power2.in" },
        ],
      },
      0,
    )
    .to(clone, { scale: 0.14, opacity: 0.5, duration: 0.75, ease: "power2.in" }, 0);
}
