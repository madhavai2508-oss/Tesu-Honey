"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { commerce, shopCopy } from "@/content/site";
import { useCart } from "@/lib/cart-store";
import { cn } from "@/lib/utils";

/**
 * Quantity stepper (− 1 +) aur uske bagal mein "Add to cart".
 * Product card aur product page, dono jagah yahi use hota hai.
 */
export function ProductBuyRow({
  slug,
  inStock,
  className,
  /** true karne pe stepper aur button beech mein aa jaate hain */
  centered = false,
}: {
  slug: string;
  inStock: boolean;
  className?: string;
  centered?: boolean;
}) {
  const { addProduct } = useCart();
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState(false);

  if (!inStock) {
    return (
      <Button variant="tesu" size="tesu" className={className} disabled>
        {shopCopy.soldOut}
      </Button>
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
          className="px-3 py-2 text-body transition-opacity hover:opacity-60"
        >
          −
        </button>
        <span className="min-w-6 text-center text-meta tabular-nums">
          {qty}
        </span>
        <button
          type="button"
          aria-label="Increase quantity"
          disabled={qty >= commerce.maxQtyPerProduct}
          onClick={() =>
            setQty((q) => Math.min(commerce.maxQtyPerProduct, q + 1))
          }
          className="px-3 py-2 text-body transition-opacity hover:opacity-60 disabled:opacity-25"
        >
          +
        </button>
      </div>

      <Button
        variant="tesu"
        size="tesu"
        className="flex-1"
        onClick={() => {
          addProduct(slug, qty);
          setAdded(true);
          window.setTimeout(() => setAdded(false), 1600);
        }}
      >
        {added ? shopCopy.added : shopCopy.addToCart}
      </Button>
    </div>
  );
}
