import type { Metadata } from "next";
import Link from "next/link";

import { Nav } from "../components/Nav";
import { SiteFooter } from "../components/footer/SiteFooter";
import { HoneyShowcase } from "../components/honeys/HoneyShowcase";
import { JsonLd } from "../components/seo/JsonLd";
import { guides } from "../guide/guides";
import { abs, breadcrumbLd, social } from "../seo";

/**
 * OUR HONEY: /honey
 *
 * "Our honeys" and the "Honey guide" used to be two places; they are one page now. The four honeys
 * first (tap one to see everything about it and buy it), then the guide: plain answers about honey.
 * `/guide` is an alias of this page; the articles keep their own addresses (`/guide/<slug>`).
 */
export const metadata: Metadata = {
  title: "Our Honey: Four Single-Origin Honeys and a Plain Guide to Honey",
  description:
    "Tulsi, Acacia, Multifloral and Barseem honey from Dihat's own apiaries, with plain answers on how to identify pure honey, why honey crystallises and how to use it.",
  alternates: { canonical: "https://dihat.in/honey" },
  ...social("/honey", "default", "Dihat honey and honey guide"),
};

export default function OurHoneyPage() {
  return (
    <>
      <Nav />
      <JsonLd
        data={[
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Our honey", path: "/honey" },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: "Our honey",
            url: abs("/honey"),
            hasPart: guides.map((g) => ({ "@type": "Article", headline: g.metaTitle, url: abs(`/guide/${g.slug}`) })),
          },
        ]}
      />
      <main className="dn-shop gd">
        <nav aria-label="Breadcrumb" className="hp-crumbs">
          <ol>
            <li>
              <Link href="/">Home</Link>
            </li>
            <li aria-current="page">Our honey</li>
          </ol>
        </nav>

        <header className="hs-head">
          <p className="hp-eyebrow">Our honey</p>
          <h1 className="sx-title gd-h1">Four honeys, each from its own bloom</h1>
          <p className="gd-lead">
            Tap a honey to see everything about it, with the jar sizes and prices, and to buy it. Below are
            plain answers about honey from people who keep their own bees.
          </p>
        </header>

        <HoneyShowcase showHead={false} />

        <section id="guide" className="hs-guide" aria-labelledby="hs-guide-h">
          <h2 id="hs-guide-h" className="sx-title gd-h2">
            Honey guide
          </h2>
          <p className="gd-lead">
            How to tell pure honey from the rest, how our four honeys differ, why honey sets hard, and how to
            use it.
          </p>
          <ul className="gd-list">
            {guides.map((g) => (
              <li key={g.slug}>
                <Link href={`/guide/${g.slug}`}>
                  <span className="gd-list__meta">{g.minutes} min read</span>
                  <strong>{g.title}</strong>
                  <span>{g.description}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
