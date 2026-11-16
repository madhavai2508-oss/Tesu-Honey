"use client";

import { useState } from "react";
import Link from "next/link";

import { giftChoices, giftPacks, type GiftPack, type GiftPrice } from "../../gift-collections";
import { Stagger } from "../motion/Stagger";
import { GiftPackCard } from "./GiftPackCard";
import { GiftPackDialog } from "./GiftPackDialog";

/**
 * Gift packs — four boxes (1, 2, 3 or 4 jars), the buyer picks the honeys
 * in a dialog. This is the section `/shop#gift-packs` links to (the corporate
 * gifting page, its form and the FAQ all send people here).
 *
 * Same frame as "Our honeys" (`.sx-catalog`, same grid), so the two sit
 * one under the other as one shop. The dialog is held here, one for the
 * whole section, rather than inside each card.
 */
export function GiftCollectionsSection({
  prices,
  availableSizes,
}: {
  prices: GiftPrice[];
  /** Box sizes that can be bought now; null = unknown, so none is marked sold out. */
  availableSizes: number[] | null;
}) {
  const [open, setOpen] = useState<{ pack: GiftPack; mode: "cart" | "order" } | null>(null);

  const jarPrices = giftChoices
    .map((h) => prices.find((p) => p.slug === h.slug)?.price)
    .filter((n): n is number => typeof n === "number");
  const cheapest = jarPrices.length ? Math.min(...jarPrices) : null;

  const soldOut = (size: number) => availableSizes !== null && !availableSizes.includes(size);
  const allSoldOut = giftPacks.every((p) => soldOut(p.size));

  return (
    <section id="gift-packs" className="dn-shop sx-catalog">
      <div className="sx-catalog-wrap">
        <header className="sx-catalog-head">
          <div>
            <h2 className="sx-title sx-catalog-title">Gift packs</h2>
            <p className="sx-catalog-sub">
              {allSoldOut
                ? "Our gift boxes are sold out for now."
                : "Ready-to-gift boxes of one to four jars. You choose the honeys; we wrap them."}{" "}
              Planning for a team or a client list?{" "}
              <Link href="/gifting/corporate" className="sx-pack-link">
                Corporate gifting
              </Link>
            </p>
          </div>
        </header>

        <Stagger className="sx-grid sx-pack-grid" gap={0.06}>
          {giftPacks.map((pack) => (
            <GiftPackCard
              key={pack.key}
              pack={pack}
              from={cheapest === null ? null : cheapest * pack.size}
              soldOut={soldOut(pack.size)}
              onChoose={(mode) => setOpen({ pack, mode })}
            />
          ))}
        </Stagger>
      </div>

      {open && (
        <GiftPackDialog
          pack={open.pack}
          prices={prices}
          mode={open.mode}
          onClose={() => setOpen(null)}
        />
      )}
    </section>
  );
}
