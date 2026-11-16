import Image from "next/image";
import Link from "next/link";

import { honeys } from "../../honeys";
import { honeyPages } from "../../honey/honey-content";
import { Stagger } from "../motion/Stagger";

/** One colour per honey, the same four the site already uses. */
const TINT: Record<string, string> = {
  tulsi: "var(--dn-tulsi)",
  acacia: "#d9c19a",
  multifloral: "var(--dn-multiflora)",
  barseem: "var(--dn-barseem)",
};

/**
 * OUR HONEYS on the home page: what each honey is, not a shelf to buy from.
 *
 * Each card says what you get with this honey (its taste, the bloom it comes from, a way to use
 * it, the jar sizes) using only words the honey pages already carry: no health claims, no
 * "organic", no lab claims. No price and no cart button here: buying is on the Shop page.
 */
export function HoneyShowcase({ showHead = true }: { showHead?: boolean }) {
  return (
    <section id="our-honeys" className={`dn-shop sx-catalog hs ${showHead ? "" : "hs--bare"}`}>
      <div className="sx-catalog-wrap">
        {showHead && (
          <header className="sx-catalog-head">
            <div>
              <h2 className="sx-title sx-catalog-title">Our honeys</h2>
              <p className="sx-catalog-sub">
                Four single-origin honeys, each from its own bloom. Choose by the taste you like.
              </p>
            </div>
            <Link href="/honey" className="sx-btn sx-btn-ghost">
              Our honey and honey guide
            </Link>
          </header>
        )}

        <Stagger className="hs-grid" gap={0.08}>
          {honeys.map((h) => {
            const page = honeyPages[h.slug];
            const jars = h.sizes.map((s) => s.label).join(" · ");
            return (
              <article key={h.slug} className="hs-card" style={{ "--hs-c": TINT[h.slug] } as React.CSSProperties}>
                <div className="hs-art">
                  <div className="hs-flower" aria-hidden>
                    <Image src={h.flower} alt="" fill sizes="(min-width: 1024px) 9vw, 24vw" className="object-contain object-bottom" />
                  </div>
                  <div className="hs-jar">
                    <Image src={h.bottle} alt={`${h.name}, 400 g jar`} fill sizes="(min-width: 1024px) 15vw, 40vw" className="object-contain object-bottom" />
                  </div>
                </div>

                <div className="hs-body">
                  <h3 className="hs-name">
                    <Link href={`/honey/${h.slug}`}>{h.name}</Link>
                  </h3>
                  <p className="hs-taste">{page.taste}</p>

                  <dl className="hs-facts">
                    <div>
                      <dt>Made from</dt>
                      <dd>{page.bloom}</dd>
                    </div>
                    <div>
                      <dt>Try it</dt>
                      <dd>{page.ways[0]}</dd>
                    </div>
                    <div>
                      <dt>Jar sizes</dt>
                      <dd>{jars}</dd>
                    </div>
                  </dl>

                  <div className="hs-actions">
                    <Link href={`/honey/${h.slug}`} className="sx-btn sx-btn-ghost">
                      Explore {h.shortName}
                    </Link>
                    <Link href="/shop" className="hs-shop">
                      Shop →
                    </Link>
                  </div>
                </div>
              </article>
            );
          })}
        </Stagger>
      </div>
    </section>
  );
}
