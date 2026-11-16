import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Phone } from "lucide-react";

import { Nav } from "../components/Nav";
import { SiteFooter } from "../components/footer/SiteFooter";
import { contact } from "../footer-content";
import { social } from "../seo";
import { CampaignRedirect } from "./components/hub/CampaignRedirect";
import { PlanGift } from "./components/hub/PlanGift";
import { RotatingTagline } from "./components/hub/RotatingTagline";
import { hub, options, trust } from "./hub-content";

/**
 * GIFTING: /gifting
 *
 * The front page of gifting: a rotating tagline and the ways to give Dihat honey. Corporate
 * gifting (the enquiry flow) is one card and lives at /gifting/corporate. Words are in
 * `hub-content.ts`; styles are the `gh-*` set in `hub.css`.
 */
export const metadata: Metadata = {
  title: "Gifting: Honey Gifts from Dihat",
  description:
    "Honey from our own apiaries, packed in glass, as a gift: corporate gifting today, with gift boxes, festive and wedding gifts on the way.",
  alternates: { canonical: "https://dihat.in/gifting" },
  ...social("/gifting", "gifting", "Dihat honey gifts"),
};

export default function GiftingHubPage() {
  return (
    <>
      <Nav />
      <CampaignRedirect />
      <main className="dg gh">
        {/* ── Hero ── */}
        <section className="dg-section gh-hero" aria-labelledby="gh-title">
          <div className="dg-wrap gh-hero__inner">
            <div className="gh-hero__copy">
              <p className="dg-eyebrow">{hub.eyebrow}</p>
              <h1 id="gh-title" className="dg-h1 gh-title">{hub.title}</h1>
              <RotatingTagline />
              <p className="gh-intro">{hub.intro}</p>
              <div className="gh-hero__actions">
                <PlanGift />
                <a href="#ways-to-give" className="dg-btn dg-btn--ghost">
                  See all options
                </a>
              </div>
            </div>
            <div className="gh-hero__art">
              <Image
                src="/images/gifting/diwali/four-jars-cutout.webp"
                alt="Dihat Tulsi, Multiflora, Berseem and Acacia honey, four 400 g jars side by side"
                width={1200}
                height={640}
                priority
                sizes="(min-width: 900px) 52vw, 100vw"
              />
            </div>
          </div>
          <ul className="dg-wrap gh-trust" aria-label="What Dihat brings to gifting">
            {trust.map((t) => (
              <li key={t}>{t}</li>
            ))}
          </ul>
        </section>

        {/* ── Options ── */}
        <section id="ways-to-give" className="dg-section gh-options" aria-labelledby="gh-options-h">
          <div className="dg-wrap">
            <h2 id="gh-options-h" className="dg-h2">{hub.optionsTitle}</h2>
            <p className="gh-lede">{hub.optionsIntro}</p>

            <ul className="gh-grid">
              {options.map((o) => {
                const live = o.status === "live" && o.href;
                const body = (
                  <>
                    <div className="gh-card__media">
                      <Image src={o.image} alt={o.imageAlt} fill sizes="(min-width: 900px) 280px, 50vw" />
                      <span className={`gh-chip ${live ? "gh-chip--live" : ""}`}>
                        {live ? "Available" : "Coming soon"}
                      </span>
                    </div>
                    <div className="gh-card__body">
                      <h3 className="gh-card__title">{o.title}</h3>
                      <p className="gh-card__text">{o.blurb}</p>
                      <span className="gh-card__cta" aria-hidden={!live}>
                        {live ? `${o.cta ?? "Explore"} →` : "Opening soon"}
                      </span>
                    </div>
                  </>
                );
                return (
                  <li key={o.id}>
                    {live ? (
                      <Link href={o.href!} className="gh-card">{body}</Link>
                    ) : (
                      <div className="gh-card gh-card--soon">{body}</div>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        {/* ── Closing ── */}
        <section className="dg-section gh-closing" aria-labelledby="gh-closing-h">
          <div className="dg-wrap gh-closing__inner">
            <h2 id="gh-closing-h" className="dg-h2">{hub.closingTitle}</h2>
            <p className="gh-lede">{hub.closingText}</p>
            <div className="gh-closing__actions">
              <PlanGift />
              <a href={contact.tel} className="dg-btn dg-btn--ghost">
                <Phone size={18} strokeWidth={1.5} aria-hidden />
                {contact.phone}
              </a>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
