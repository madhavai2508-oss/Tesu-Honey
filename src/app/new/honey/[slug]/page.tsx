import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { api, safeRead, type ApiProduct } from "@/lib/api";
import { formatPrice } from "@/content/products";
import { Nav } from "../../components/Nav";
import { SiteFooter } from "../../components/footer/SiteFooter";
import { Reveal } from "../../components/Reveal";
import { HoneyProductCard } from "../../components/honeys/HoneyProductCard";
import { JsonLd } from "../../components/seo/JsonLd";
import { honeys } from "../../honeys";
import { breadcrumbLd, social } from "../../seo";
import { honeyPages } from "../honey-content";
import { honeyProductLd } from "../product-ld";
import { GuideAccordion } from "../GuideAccordion";

/**
 * One page per honey: /honey/tulsi, /honey/acacia, /honey/multifloral,
 * /honey/barseem.
 *
 * These are the pages that can rank for "buy tulsi honey online" and the like:
 * before, each honey existed only as a card on the home page, with no address
 * of its own for Google to list. Each page has the honey's own text, the three
 * jar sizes with live prices and the same Add to cart as the home page, links
 * to the other honeys, and product data for Google (`product-ld.ts`).
 *
 * `dynamicParams = false`: only the four known slugs exist; anything else is a
 * real 404, not an empty page Google could index.
 */
export const dynamicParams = false;

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return honeys.map((h) => ({ slug: h.slug }));
}

const lowest = (products: ApiProduct[], slugs: string[]) => {
  const prices = slugs.flatMap((s) => products.find((p) => p.slug === s)?.price ?? []);
  return prices.length ? Math.min(...prices) : null;
};

async function load(slug: string) {
  const honey = honeys.find((h) => h.slug === slug);
  if (!honey) notFound();
  const products = await safeRead(api.products(), [] as ApiProduct[], `Honey page ${slug}`);
  return { honey, content: honeyPages[slug], products };
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const { honey, content, products } = await load(slug);
  const from = lowest(products, honey.sizes.map((s) => s.slug));
  const path = `/honey/${slug}`;

  const description =
    `${honey.name}: ${content.taste.toLowerCase()}. Pure natural honey from Dihat's own apiaries, ` +
    `in 125 g, 225 g & 400 g jars${from ? ` from ${formatPrice(from)}` : ""}. Delivered across India.`;

  return {
    title: `Buy ${honey.name} Online — 125 g, 225 g & 400 g`,
    description,
    alternates: { canonical: path },
    ...social(path, slug, `${honey.name} by Dihat`),
  };
}

const WHY = [
  "From our own apiaries in rural India",
  "100% natural: no added sugar, syrup, colour or flavour",
  "Packed in glass jars and shipped across India",
  "FSSAI licence 22226093000530",
];

export default async function HoneyPage({ params }: Params) {
  const { slug } = await params;
  const { honey, content, products } = await load(slug);
  const path = `/honey/${slug}`;
  const priceOf = (s: string) => {
    const p = products.find((x) => x.slug === s);
    return p ? { slug: p.slug, price: p.price, size: p.size, compareAt: p.compareAtPrice } : undefined;
  };
  const from = lowest(products, honey.sizes.map((s) => s.slug));
  const top = priceOf(honey.sizes[0].slug);
  const percentOff =
    top?.compareAt && top.compareAt > top.price ? Math.round(((top.compareAt - top.price) / top.compareAt) * 100) : 0;
  const others = honeys.filter((h) => h.slug !== slug);

  const product = honeyProductLd(honey, path, products, content.intro[0]);

  return (
    <>
      <Nav />
      <JsonLd
        data={[
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Our honey", path: "/honey" },
            { name: honey.name, path },
          ]),
          ...(product ? [product] : []),
        ]}
      />
      <main className="dn-shop hp">
        <nav aria-label="Breadcrumb" className="hp-crumbs">
          <ol>
            <li>
              <Link href="/">Home</Link>
            </li>
            <li>
              <Link href="/honey">Our honey</Link>
            </li>
            <li aria-current="page">{honey.name}</li>
          </ol>
        </nav>

        {/* ── Top: the jar, the name, the price ── */}
        <header className="hp-top">
          <div className="hp-art">
            <div className="hp-art__flower" aria-hidden>
              <Image src={honey.flower} alt="" fill sizes="(min-width: 900px) 20vw, 40vw" className="object-contain object-bottom" />
            </div>
            <div className="hp-art__jar">
              <Image
                src={honey.bottle}
                alt={`${honey.name}, 400 g glass jar`}
                fill
                sizes="(min-width: 900px) 30vw, 70vw"
                loading="eager"
                fetchPriority="high"
                className="object-contain object-bottom"
              />
            </div>
          </div>

          <div className="hp-info">
            <p className="hp-eyebrow">Single-origin honey · {content.bloom}</p>
            <h1 className="sx-title hp-h1">{honey.name}</h1>
            <p className="hp-taste">{content.taste}</p>

            {from !== null && (
              <p className="hp-from">
                <span>From</span> <strong>{formatPrice(from)}</strong>
                {percentOff > 0 && <span className="sx-badge sx-badge-good">{percentOff}% off</span>}
              </p>
            )}

            <div className="hp-prose">
              {content.intro.map((p) => (
                <p key={p.slice(0, 24)}>{p}</p>
              ))}
              <p>{content.alsoSearchedAs}</p>
            </div>

            <ul className="hp-why">
              {WHY.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        </header>

        {/* ── The three jar sizes ── */}
        <section className="hp-section" aria-labelledby="hp-sizes">
          <h2 id="hp-sizes" className="sx-title hp-h2">
            Choose your jar size
          </h2>
          <p className="hp-lead">
            The bigger the jar, the less you pay per 100 g. Add to cart here or{" "}
            <Link href="/honey">see all our honeys</Link>.
          </p>
          <div className="hp-sizes">
            {honey.sizes.map((size) => (
              <HoneyProductCard
                key={size.slug}
                honey={honey}
                size={size}
                price={priceOf(size.slug)}
                catalogLoaded={products.length > 0}
                linkToPage={false}
              />
            ))}
          </div>
        </section>

        {/* ── Ways to enjoy, and one honest note ── */}
        <section className="hp-section hp-two" aria-labelledby="hp-ways">
          <Reveal once>
            <h2 id="hp-ways" className="sx-title hp-h2">
              Ways to enjoy {honey.name.replace(" Honey", "")} honey
            </h2>
            <ul className="hp-ways">
              {content.ways.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </Reveal>
          <Reveal once>
            <h2 className="sx-title hp-h2">Good to know</h2>
            <p className="hp-prose-p">
              Raw honey crystallises, settles, and tastes a little different from one harvest to the next. That is
              honey being honey. To loosen a jar that has set, stand it in warm water for a few minutes.
            </p>
            <p className="hp-prose-p">
              Delivery charges depend on the number of jars and are shown in your cart before you pay. See{" "}
              <Link href="/shipping-returns">shipping &amp; returns</Link>.
            </p>
          </Reveal>
        </section>

        {/* ── The honey guide, in full, where you can also buy ── */}
        <section id="honey-guide" className="hp-section" aria-labelledby="hp-guide">
          <h2 id="hp-guide" className="sx-title hp-h2">
            Honey guide
          </h2>
          <p className="hp-lead">
            Plain answers from people who keep their own bees. Open any one to read it here.
          </p>
          <GuideAccordion />
        </section>

        {/* ── Other honeys + gifting ── */}
        <section className="hp-section" aria-labelledby="hp-more">
          <h2 id="hp-more" className="sx-title hp-h2">
            More honeys from Dihat
          </h2>
          <ul className="hp-more">
            {others.map((h) => (
              <li key={h.slug}>
                <Link href={`/honey/${h.slug}`} className="hp-more__card">
                  <span className="hp-more__img">
                    <Image src={h.bottle} alt="" fill sizes="120px" className="object-contain" />
                  </span>
                  <span>
                    <strong>{h.name}</strong>
                    <span>{honeyPages[h.slug].taste}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          <p className="hp-lead">
            Buying for a team or clients? See our <Link href="/gifting/corporate">corporate honey gifting</Link>, or read{" "}
            <Link href="/our-story">our story</Link>.
          </p>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
