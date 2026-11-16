"use client";

import { useState } from "react";

import { honeys } from "../../honeys";
import { type GiftPrice } from "../../gift-collections";
import { formatPrice } from "@/content/products";
import { slabRows, type ShippingSlab } from "@/lib/shipping";
import { Stagger } from "../motion/Stagger";
import { HoneyProductCard } from "./HoneyProductCard";

/**
 * ─────────────────────────────────────────────────────────────
 *  OUR HONEYS
 * ─────────────────────────────────────────────────────────────
 *  Heading, size filter, a one-line shipping note, then every jar as its
 *  own card: four honeys x three sizes = twelve cards, one row per size so
 *  the same size sits side by side.
 *
 *  The filter only narrows the rows (All / 125 g / 225 g / 400 g). Each
 *  change remounts the rows, which replays their staggered entrance — the
 *  motion shows that the list changed.
 *
 *  Prices come from the server. If the backend is unreachable `prices`
 *  arrives empty and the cards render without a price; an invented price
 *  is never shown. A jar missing from a catalog that DID load is not made
 *  yet, and its card says so.
 *
 *  The section is `.dn-shop`: Inter for all the text, brand serif only for
 *  the title.
 * ─────────────────────────────────────────────────────────────
 */
export function HoneyGiftSection({
  prices,
  shippingSlabs = [],
  id = "our-honeys",
  title = "Our honeys",
  subtitle = "Four single-origin honeys, each in three jar sizes. The bigger the jar, the less you pay per 100 g.",
}: {
  prices: GiftPrice[];
  /** Shipping ladder from the server, for the shipping note. Empty hides it. */
  shippingSlabs?: ShippingSlab[];
  /** The Shop page passes its own, so the home page's #our-honeys stays unique. */
  id?: string;
  title?: string;
  subtitle?: string;
}) {
  const [filter, setFilter] = useState<string>("all");

  const priceOf = (slug: string) => prices.find((x) => x.slug === slug);

  // Row i = the i-th size of every honey (125 g, then 225 g, then 400 g)
  const sizeRows = honeys[0].sizes.map((size, i) => ({
    label: size.label,
    cards: honeys.map((honey) => ({ honey, size: honey.sizes[i] })),
  }));
  const visible = filter === "all" ? sizeRows : sizeRows.filter((r) => r.label === filter);

  const last = shippingSlabs[shippingSlabs.length - 1];

  return (
    <section id={id} className="dn-shop sx-catalog">
      <div className="sx-catalog-wrap">
        {/* ---- Heading + filter ---- */}
        <header className="sx-catalog-head">
          <div>
            <h2 className="sx-title sx-catalog-title">{title}</h2>
            <p className="sx-catalog-sub">{subtitle}</p>
          </div>

          <div className="sx-filter" role="group" aria-label="Filter by jar size">
            {["all", ...sizeRows.map((r) => r.label)].map((value) => (
              <button
                key={value}
                type="button"
                className="sx-chip"
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                {value === "all" ? "All sizes" : value}
              </button>
            ))}
          </div>
        </header>

        {last && (
          <div className="sx-ship">
            <span className="sx-ship-label">Packing + shipping across India</span>
            <ul className="sx-ship-list">
              {slabRows(shippingSlabs).map((r) => (
                <li key={r.jars} className="sx-badge sx-badge-soft">
                  {r.jars} · {formatPrice(r.charge)}
                </li>
              ))}
              <li className="sx-badge sx-badge-gold">More than {last.upToJars} jars · quotation</li>
            </ul>
          </div>
        )}

        {/* ---- One row per size ---- */}
        {visible.map((row) => (
          <div key={row.label} className="sx-row">
            <h3 className="sx-row-title">{row.label} jars</h3>

            <Stagger key={`${filter}-${row.label}`} className="sx-grid" gap={0.06}>
              {row.cards.map(({ honey, size }) => (
                <HoneyProductCard
                  key={size.slug}
                  honey={honey}
                  size={size}
                  price={priceOf(size.slug)}
                  catalogLoaded={prices.length > 0}
                />
              ))}
            </Stagger>
          </div>
        ))}
      </div>
    </section>
  );
}
