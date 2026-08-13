import { HeroHeader } from "./HeroHeader";
import { HeroContent } from "./HeroContent";
import { ScrollIndicator } from "./ScrollIndicator";

/**
 * ─────────────────────────────────────────────────────────────
 *  HERO — reference screenshot ke hisaab se
 * ─────────────────────────────────────────────────────────────
 *  Layout:
 *    upar        → header (logo | nav | account+bag) — hero ke ANDAR,
 *                  alag navbar nahi
 *    neeche-bayein → headline, divider, statement, CTA
 *    beech + daayein → JAAN-BUJH KE KHAALI (user baad mein khud media
 *                  daalenge — dekho `HeroMediaSlot` ka comment)
 *    neeche-daayein → scroll indicator
 *
 *  Vertical rhythm: `justify-between` header ko upar rakhta hai aur
 *  content ko neeche; content apni bottom padding se ~82% pe aata
 *  hai. Content ko beech mein center karne ki koshish MAT karna —
 *  upar ki badi khaali jagah is composition ka hissa hai.
 *
 *  Background `--dn-bg` hai, jo bilkul #F4EADE hai — flat, koi
 *  gradient/texture/grain nahi.
 */
export function Hero() {
  return (
    <section
      className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden"
      style={{ background: "var(--dn-bg)" }}
    >
      <HeroHeader />

      {/*
        Reserved hero media area.

        Beech aur daayein ka bada khaali hissa jaan-bujh ke khaali hai —
        user yahan baad mein khud media daalenge. Ye slot BILKUL
        invisible hai: koi background, border, label, icon, outline ya
        shadow nahi, aur `pointer-events-none` hai taaki neeche kisi
        cheez ka click na roke.

        Media daalte waqt bas iske andar rakh dena — layout ke aas-paas
        kuch badalne ki zaroorat nahi.
      */}
      <div
        data-hero-media-slot
        aria-hidden
        className="pointer-events-none absolute inset-y-0 right-0 hidden w-[58%] md:block"
      />

      <HeroContent />

      <ScrollIndicator />
    </section>
  );
}
