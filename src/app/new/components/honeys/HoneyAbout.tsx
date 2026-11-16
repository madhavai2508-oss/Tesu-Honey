import Link from "next/link";

import { honeyPages } from "../../honey/honey-content";
import { honeys } from "../../honeys";

/**
 * The home page's one block of plain words about the honey.
 *
 * Until now the page was a headline and product cards: very little text for a
 * search engine to read, and nothing that says in a sentence what Dihat sells
 * and where it comes from. This block says it once, in normal language (no
 * keyword lists), and links to each honey's own page with the honey's name as
 * the link text, which is how those pages get found.
 *
 * Every claim here is already on the site (Our Story, the labels, the
 * invoices); nothing about health, "organic" or lab testing.
 */
export function HoneyAbout() {
  return (
    <section className="dn-shop sx-catalog hp-about" aria-labelledby="hp-about-h">
      <div className="sx-catalog-wrap">
        <h2 id="hp-about-h" className="sx-title sx-catalog-title">
          Pure honey from our own apiaries in rural India
        </h2>
        <div className="hp-about__text">
          <p>
            Dihat sells pure, natural honey from apiaries we keep ourselves. Each honey comes from its own bloom:
            Tulsi, Acacia, Multifloral (wildflower) and Barseem (also spelt berseem). That is why every jar tastes
            of the place and the season it was made in.
          </p>
          <p>
            Nothing is added: no sugar, no syrup, no colour, no flavour. Every jar is filled into glass, sealed,
            labelled and packed in Indore, Madhya Pradesh, then delivered across India. Our FSSAI licence number is
            22226093000530.
          </p>
        </div>

        <ul className="hp-about__links">
          {honeys.map((h) => (
            <li key={h.slug}>
              <Link href={`/honey/${h.slug}`}>
                <strong>{h.name}</strong>
                <span>{honeyPages[h.slug].taste}</span>
              </Link>
            </li>
          ))}
        </ul>

        <p className="hp-about__more">
          <Link href="/honey">Our honey and honey guide</Link> · <Link href="/our-story">Read our story</Link> ·{" "}
          <Link href="/gifting/corporate">Corporate honey gifting</Link> · <Link href="/faq">Questions about orders and delivery</Link>
        </p>
      </div>
    </section>
  );
}
