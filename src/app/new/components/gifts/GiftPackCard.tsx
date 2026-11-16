"use client";

import Image from "next/image";

import { formatPrice } from "@/content/products";
import type { GiftPack } from "../../gift-collections";

/**
 * One gift box card — the same card as a honey (`.sx-pcard`), so the two
 * rows read as one shop.
 *
 * No quantity stepper here: a box is not a single product, the buyer must
 * first say which honeys go in it. Both buttons open the dialog; "Order
 * now" is the same dialog that ends on the cart page. The dialog itself
 * lives in `GiftCollectionsSection`, not in the card — the card moves and
 * scales on hover, and a `position: fixed` dialog inside a transformed
 * parent is placed against the card instead of the screen.
 *
 * A sold-out size keeps its card (so the shelf does not change shape) but is
 * dimmed, labelled, and has no way to open the dialog or add anything.
 *
 * `from` is the cheapest possible box (the cheapest jar x the box size).
 * Null when the backend's prices did not load: no price beats a made-up one.
 */
export function GiftPackCard({
  pack,
  from,
  soldOut,
  onChoose,
}: {
  pack: GiftPack;
  from: number | null;
  soldOut: boolean;
  onChoose: (mode: "cart" | "order") => void;
}) {
  return (
    <article className={`sx-pcard${soldOut ? " sx-pcard--soldout" : ""}`} aria-label={pack.name}>
      <div className="sx-pcard-art">
        <span className="sx-badge sx-badge-soft sx-pcard-off">
          {pack.size} {pack.size === 1 ? "jar" : "jars"}
        </span>
        {soldOut && <span className="sx-pack-sold">Sold out</span>}
        <div className="sx-pack-art">
          <Image
            src={pack.image}
            alt={`${pack.name}: a Dihat honey gift box with ${pack.size} ${pack.size === 1 ? "jar" : "jars"}`}
            fill
            sizes="(min-width: 1024px) 22vw, 40vw"
            className="object-contain object-bottom"
          />
        </div>
      </div>

      <div className="sx-pcard-body">
        <div className="sx-pcard-head">
          <h3 className="sx-pcard-name">{pack.name}</h3>
        </div>
        <p className="sx-pcard-desc">{pack.description.join(" ")}</p>

        {from !== null && !soldOut && (
          <p className="sx-pcard-price">
            <span className="sx-price-from">from</span>
            <span className="sx-price-now">{formatPrice(from)}</span>
          </p>
        )}

        <div className="sx-pcard-buy sx-pack-buy">
          {soldOut ? (
            <button type="button" disabled className="sx-btn sx-btn-ghost sx-btn-block">
              Sold out
            </button>
          ) : (
            <>
              <button type="button" onClick={() => onChoose("cart")} className="sx-btn sx-btn-primary">
                Choose honeys
              </button>
              <button type="button" onClick={() => onChoose("order")} className="sx-btn sx-btn-ghost">
                Order now
              </button>
            </>
          )}
        </div>
      </div>
    </article>
  );
}
