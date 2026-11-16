"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";

import { formatPrice } from "@/content/products";
import { flyToCart } from "../../lib/motion";
import { CardBuyRow } from "./CardBuyRow";
import type { Honey, HoneySize } from "../../honeys";
import type { GiftPrice } from "../../gift-collections";

/**
 * One product card — ONE jar in ONE size.
 *
 * Every variant (Tulsi 125 g, Tulsi 225 g, Tulsi 400 g, …) is its own
 * card; `HoneyGiftSection` lays them out by size so prices compare at a
 * glance. Top to bottom: the jar with its own flower, the name and size,
 * one line of description, the price (with the per-100 g rate, which is
 * what makes the bigger jars worth choosing), and the buy row.
 *
 * Add to cart sends the jar photo to the bag icon in the header
 * (`flyToCart`) — the one motion on the card that answers the buyer's
 * own action. Hover only lifts the card and tips the jar.
 *
 * Layout and styles live in `catalog.css` (`.sx-pcard*`); on a phone the
 * card turns sideways — photo left, details right — so twelve of them
 * stay scannable.
 */
export function HoneyProductCard({
  honey,
  size,
  price,
  catalogLoaded,
  linkToPage = true,
}: {
  honey: Honey;
  size: HoneySize;
  /** This jar's price from the server. `undefined` with a loaded catalog
      means the jar is not in the backend yet and cannot be bought. */
  price: GiftPrice | undefined;
  /**
   * Whether the catalog came back at all.
   *
   * "No price for this jar" means two different things:
   *   catalog loaded, jar missing  → not made yet: say "Coming soon".
   *   catalog did not load (API down) → we know nothing. The buy row
   *       stays so the cart still works; only the price is missing.
   */
  catalogLoaded: boolean;
  /** The name links to the honey's own page (`/honey/<slug>`), which is how
      Google finds those pages and what words point at them. Off on that page. */
  linkToPage?: boolean;
}) {
  const jar = useRef<HTMLImageElement>(null);
  const comingSoon = catalogLoaded && !price;

  const offer = price && price.compareAt && price.compareAt > price.price ? price : null;
  const percentOff = offer ? Math.round(((offer.compareAt! - offer.price) / offer.compareAt!) * 100) : 0;

  /* "125 g" → 125. The rate per 100 g is derived from the server's price
     and the jar's own label, never typed in. */
  const grams = parseFloat(size.label);
  const per100 = price && grams > 0 ? Math.round((price.price / grams) * 100) : null;

  return (
    <article className="sx-pcard" aria-label={`${honey.name}, ${size.label}`}>
      <div className="sx-pcard-art">
        {offer && <span className="sx-badge sx-badge-good sx-pcard-off">{percentOff}% off</span>}

        <div className="sx-pcard-stage">
          <div className="sx-pcard-flower" aria-hidden>
            <Image
              src={honey.flower}
              alt=""
              fill
              sizes="(min-width: 1024px) 9vw, 24vw"
              className="object-contain object-bottom"
            />
          </div>
          <div className="sx-pcard-jar">
            <Image
              ref={jar}
              src={size.bottle}
              alt={`${honey.name}, ${size.label}`}
              fill
              sizes="(min-width: 1024px) 15vw, 40vw"
              className="object-contain object-bottom"
            />
          </div>
        </div>
      </div>

      <div className="sx-pcard-body">
        <div className="sx-pcard-head">
          <h3 className="sx-pcard-name">
            {linkToPage ? (
              <Link href={`/honey/${honey.slug}`} className="sx-pcard-link">
                {honey.name}
              </Link>
            ) : (
              honey.name
            )}
          </h3>
          <span className="sx-badge sx-badge-soft">{size.label}</span>
        </div>

        <p className="sx-pcard-desc">{honey.description.join(" ")}</p>

        {price && (
          <p className="sx-pcard-price">
            <span className="sx-price-now">{formatPrice(price.price)}</span>
            {offer && (
              <span className="sx-price-was">
                <span className="sr-only">Earlier </span>
                {formatPrice(offer.compareAt!)}
              </span>
            )}
            {per100 && <span className="sx-price-unit">{formatPrice(per100)} / 100 g</span>}
          </p>
        )}

        <div className="sx-pcard-buy">
          {comingSoon ? (
            <p className="sx-pcard-soon">Coming soon</p>
          ) : (
            <CardBuyRow
              slug={size.slug}
              name={`${honey.name} ${size.label}`}
              onAdded={() => flyToCart(jar.current)}
            />
          )}
        </div>
      </div>
    </article>
  );
}
