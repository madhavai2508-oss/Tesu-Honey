"use client";

import { useState } from "react";
import { shopCopy } from "@/content/site";
import { useCart } from "@/lib/cart-store";
import { track } from "@/lib/track";

/**
 * `/new` ka apna buy row — purane `ProductBuyRow` ki JAGAH nahi, uske
 * SAATH. Wahi cart/track logic (`useCart`, `track`) reuse kiya hai —
 * ye already sahi hai, dobara likhne ki zaroorat nahi. Sirf DIKHNE wala
 * hissa naya hai, kyunki purane `<Button variant="brand">` ka rang
 * `--brand` (purana gold) se aata hai — naye ink/cream pill se match
 * nahi karta jo Hero aur GiftCTA mein pehle se hai.
 *
 * Copy `shopCopy` se — text ek hi jagah rehta hai, purane aur naye UI
 * dono mein wahi "Add to cart" / "Added" / "Sold out" dikhta hai.
 */
export function BuyRow({
  slug,
  inStock,
  maxQty,
  className,
}: {
  slug: string;
  inStock: boolean;
  maxQty: number;
  className?: string;
}) {
  const { addProduct } = useCart();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  const cap = Math.max(maxQty, 1);
  const current = Math.min(qty, cap);

  if (!inStock) {
    return (
      <button
        type="button"
        disabled
        className={`inline-flex items-center rounded-full px-7 py-3.5 text-sm font-medium opacity-40 ${className ?? ""}`}
        style={{
          fontFamily: "var(--dn-font-body)",
          background: "var(--dn-ink)",
          color: "var(--dn-bg)",
        }}
      >
        {shopCopy.soldOut}
      </button>
    );
  }

  return (
    <div className={`flex items-stretch gap-3 ${className ?? ""}`} style={{ fontFamily: "var(--dn-font-body)" }}>
      <div
        className="flex items-center rounded-full border"
        style={{ borderColor: "var(--dn-ink-faint)" }}
      >
        <button
          type="button"
          aria-label="Decrease quantity"
          onClick={() => setQty((q) => Math.max(1, q - 1))}
          disabled={current <= 1}
          className="px-4 py-3 text-base transition-opacity hover:opacity-60 disabled:opacity-25"
        >
          −
        </button>
        <span className="min-w-6 text-center text-sm tabular-nums">{current}</span>
        <button
          type="button"
          aria-label="Increase quantity"
          onClick={() => setQty((q) => Math.min(cap, q + 1))}
          disabled={current >= cap}
          className="px-4 py-3 text-base transition-opacity hover:opacity-60 disabled:opacity-25"
        >
          +
        </button>
      </div>

      <button
        type="button"
        onClick={() => {
          addProduct(slug, current);
          track({ eventType: "add_to_cart", slug, qty: current });
          setAdded(true);
          window.setTimeout(() => setAdded(false), 1600);
        }}
        className="flex-1 rounded-full px-7 py-3.5 text-sm font-medium transition-opacity hover:opacity-90"
        style={{ background: "var(--dn-ink)", color: "var(--dn-bg)" }}
      >
        {added ? shopCopy.added : shopCopy.addToCart}
      </button>
    </div>
  );
}
