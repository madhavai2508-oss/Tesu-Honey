import { hero } from "../gifting-content";
import { HeroStage } from "./HeroStage";
import { PlanButton } from "./PlanButton";
import { SectionHead } from "./ui";

/**
 * ─────────────────────────────────────────────────────────────
 *  HERO — THE OUTCOME (belief beat 1)
 * ─────────────────────────────────────────────────────────────
 *  The blueprint's copy-locked headline and the CTA above the fold on a
 *  390 × 844 phone; the gift fills the rest of the first screen.
 *
 *  SOURCE ORDER IS THE DESIGN. Copy → CTA → image in the DOM, as the
 *  blueprint locks it. Desktop rebuilds the 50/50 layout from that order.
 *
 *  THE IMAGE is a transparent cutout of the four honeys, standing straight
 *  on the page (`HeroStage`). It loads with priority: it is the first
 *  picture a QR visitor sees.
 * ─────────────────────────────────────────────────────────────
 */
export function Hero() {
  return (
    <section className="dg-section dg-hero" aria-labelledby="dg-hero-title">
      <div className="dg-wrap dg-hero__inner">
        <div className="dg-hero__copy">
          <SectionHead as="h1" id="dg-hero-title" eyebrow={hero.eyebrow} headline={hero.headline} reveal={false} />

          <div className="dg-hero__actions">
            {/* The id is what the sticky bar watches — see StickyCta. */}
            <span id="dg-hero-cta" className="dg-hero__cta">
              <PlanButton label={hero.cta} source="hero" />
            </span>
            <p className="dg-micro">{hero.ctaMicrocopy}</p>
          </div>
        </div>

        <HeroStage src={hero.image.src} alt={hero.image.alt} />
      </div>

      <ul className="dg-wrap dg-trust" aria-label="What Dihat brings to corporate gifting">
        {hero.trust.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </section>
  );
}
