"use client";

import Image from "next/image";
import Link from "next/link";
import { contact } from "../../footer-content";
import { faqs, finalCta, footer } from "../gifting-content";
import { emit } from "../gifting-events";
import { Accordion } from "./Accordion";
import { HeroStage } from "./HeroStage";
import { PlanButton } from "./PlanButton";
import { SectionHead } from "./ui";

/**
 * ─────────────────────────────────────────────────────────────
 *  SECTION 7 — FINAL CTA, COLLAPSED FAQs, FOOTER
 * ─────────────────────────────────────────────────────────────
 *  One last ask on the olive band, then five questions closed until
 *  tapped. The band comes first so the last full-width moment is the ask.
 *
 *  Every FAQ answer is conditional by design — MOQs, lead times, sample
 *  policy and delivery scope are still open commercial inputs, and a
 *  stated number would be a claim no one has approved.
 * ─────────────────────────────────────────────────────────────
 */

export function FinalCtaSection() {
  return (
    /*
      `id="dg-final-cta"` is watched by the sticky bar, which hides while
      this band is on screen: two identical buttons stacked on top of each
      other look like a bug.

      Olive is spent once, here — the blueprint allows it for contrast
      bands but forbids turning the page into a dark luxury identity.
    */
    <section id="dg-final-cta" className="dg-section dg-section--olive dg-final" aria-labelledby="dg-final">
      <div className="dg-wrap dg-final__grid">
        {/* A17 — the four-jar cutout, standing on the olive band */}
        <HeroStage src={finalCta.image.src} alt={finalCta.image.alt} dark eager={false} sizes="(min-width: 900px) 46vw, 92vw" />

        <div className="dg-final__copy">
          <SectionHead id="dg-final" eyebrow={finalCta.eyebrow} headline={finalCta.headline} />

          <div className="dg-final__actions">
            <PlanButton label={finalCta.cta} source="final" />
            <p className="dg-micro">{finalCta.microcopy}</p>
            <p className="dg-micro">
              Prefer to talk? Call{" "}
              <a href={contact.tel} style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}>
                {contact.phone}
              </a>{" "}
              · {contact.hours}
            </p>
          </div>

          {/* The single route back to retail. Secondary by design. */}
          <Link
            href={finalCta.secondary.href}
            onClick={() => emit("standard_gifts_click", { from: "final" })}
            className="dg-final__link"
          >
            {finalCta.secondary.label}
          </Link>
        </div>
      </div>
    </section>
  );
}

export function FaqSection() {
  return (
    <section id="faq" className="dg-section dg-faq" aria-labelledby="dg-faq">
      <div className="dg-wrap dg-narrow">
        <h2 id="dg-faq" className="dg-h2">
          FAQ
        </h2>
        <span className="dg-rule" aria-hidden="true" />

        {/* All closed: the questions are the visible copy, answers are one tap away. */}
        <Accordion
          items={faqs.map((f, i) => ({
            key: `faq-${i}`,
            title: f.q,
            content: <p className="dg-body">{f.a}</p>,
          }))}
        />
      </div>
    </section>
  );
}

/**
 * "DIHAT — Rooted in rural India.", the support number and address, and the copyright line.
 *
 * NOT the site's `SiteFooter`: that one carries shop navigation, the
 * retail-first path this page keeps out of the corporate journey.
 */
export function GiftingFooter() {
  return (
    <footer className="dg-footer">
      <div className="dg-wrap dg-footer__inner">
        {/* The logo artwork prints both lines of the brand close. */}
        <Link href="/" aria-label={`${footer.brand} — ${footer.line}`}>
          <Image
            src="/images/dihat-logo-v2.png"
            alt={`${footer.brand} — ${footer.line}`}
            width={1600}
            height={620}
            style={{ height: 44, width: "auto" }}
          />
        </Link>
        <div className="dg-small">
          <p>
            {contact.label}:{" "}
            <a href={contact.tel} style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3 }}>
              {contact.phone}
            </a>{" "}
            · {contact.hours}
          </p>
          <p>{contact.address.join(" ")}</p>
          <p>
            © {new Date().getFullYear()} {footer.rights}
          </p>
        </div>
      </div>
    </footer>
  );
}
