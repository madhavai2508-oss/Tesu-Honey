"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { shopCopy } from "@/content/site";
import { useCart } from "@/lib/cart-store";
import { track } from "@/lib/track";
import { cn } from "@/lib/utils";

/**
 * Quantity stepper (− 1 +) aur uske bagal mein "Add to cart".
 * Product card aur product page, dono jagah yahi use hota hai.
 *
 * `maxQty` API se aata hai (`product.maxPurchaseQty`) — usme admin ki
 * per-order limit AUR asli stock, dono ka kam wala hota hai. Pehle yahan
 * site.ts se hardcoded 10 lagta tha, to jis product ke sirf 3 bache hon
 * uspe bhi 10 tak badhaya jaa sakta tha, aur cart page pe jaake pata
 * chalta tha ki nahi ho paayega.
 */
export function ProductBuyRow({
  slug,
  inStock,
  maxQty,
  className,
  /** true karne pe stepper aur button beech mein aa jaate hain */
  centered = false,
}: {
  slug: string;
  inStock: boolean;
  maxQty: number;
  className?: string;
  centered?: boolean;
}) {
  const { addProduct } = useCart();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  // maxQty 0 ho sakta hai (stock khatam) — kam se kam 1 rakho warna
  // stepper ulta ho jaata hai
  const cap = Math.max(maxQty, 1);
  const current = Math.min(qty, cap);

  if (!inStock) {
    return (
      <div className={cn(centered && "flex justify-center", className)}>
        <Button variant="brand" size="brand" disabled>
          {shopCopy.soldOut}
        </Button>
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex items-stretch gap-3",
        centered && "justify-center",
        className,
      )}
    >
      <div className="flex items-center border-b border-black/30">
        <button
          type="button"
          aria-label="Decrease quantity"
          onClick={() => setQty((q) => Math.max(1, q - 1))}
          className="px-3 py-2 text-body transition-opacity hover:opacity-60 disabled:opacity-25"
          disabled={current <= 1}
        >
          −
        </button>
        <span className="min-w-6 text-center text-meta tabular-nums">
          {current}
        </span>
        <button
          type="button"
          aria-label="Increase quantity"
          disabled={current >= cap}
          onClick={() => setQty((q) => Math.min(cap, q + 1))}
          className="px-3 py-2 text-body transition-opacity hover:opacity-60 disabled:opacity-25"
        >
          +
        </button>
      </div>

      <Button
        variant="brand"
        size="brand"
        className="flex-1"
        onClick={() => {
          addProduct(slug, current);
          // Admin ke analytics ke liye — anonymous, aur fail ho to chup-chaap
          track({ eventType: "add_to_cart", slug, qty: current });
          setAdded(true);
          window.setTimeout(() => setAdded(false), 1600);
        }}
      >
        {added ? shopCopy.added : shopCopy.addToCart}
      </Button>
    </div>
  );
}
