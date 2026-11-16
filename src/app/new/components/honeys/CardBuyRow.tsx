"use client";

import { shopCopy } from "@/content/site";
import { useCart } from "@/lib/cart-store";
import { lineId } from "@/lib/cart-types";
import { track } from "@/lib/track";
import { bumpCart } from "../../lib/motion";

/**
 * A card's buy control — one thing at a time.
 *
 *   not in the cart   [      Add to cart      ]
 *   in the cart       [  −    2    +  ]
 *
 * The first press adds one jar and the button becomes a quantity stepper
 * in the same spot. The stepper IS the cart: it reads and writes the real
 * cart line, so it always shows how many are in the cart, − at 1 takes the
 * jar out again (the button comes back), and nothing can be added by
 * accident without the number changing in front of the buyer. That is why
 * the old "add one more?" confirmation is gone.
 *
 * Until the cart has loaded from localStorage the button is shown, so the
 * server and browser render the same HTML.
 */
const MAX = 10; // the real limit is on the server (`cart.max_qty_per_product`)

export function CardBuyRow({
  slug,
  name,
  onAdded,
}: {
  slug: string;
  name: string;
  /** Runs when the first jar goes in — the card flies the photo to the bag. */
  onAdded?: () => void;
}) {
  const { lines, addProduct, setQty, ready } = useCart();

  const inCart = ready
    ? lines.filter((l) => l.kind === "product" && l.slug === slug).reduce((n, l) => n + l.qty, 0)
    : 0;

  const add = () => {
    addProduct(slug, 1);
    track({ eventType: "add_to_cart", slug, qty: 1 });
  };

  if (inCart === 0) {
    return (
      <button
        type="button"
        className="sx-btn sx-btn-primary sx-btn-block sx-buy-add"
        onClick={() => {
          add();
          onAdded?.();
        }}
      >
        {shopCopy.addToCart}
      </button>
    );
  }

  const id = lineId({ kind: "product", slug, qty: 1 });

  return (
    <div className="sx-qtybar" role="group" aria-label={`${name} in your cart`}>
      <button
        type="button"
        aria-label={inCart === 1 ? `Remove ${name} from cart` : `Decrease ${name} quantity`}
        onClick={() => setQty(id, inCart - 1)}
      >
        −
      </button>

      {/* `key` replays the tick each time the number changes; aria-live
          lets a screen reader hear the new count */}
      <output key={inCart} className="sx-qtybar-num" aria-live="polite">
        {inCart}
      </output>

      <button
        type="button"
        aria-label={`Increase ${name} quantity`}
        disabled={inCart >= MAX}
        title={inCart >= MAX ? `Maximum ${MAX} per order` : undefined}
        onClick={() => {
          add();
          bumpCart();
        }}
      >
        +
      </button>
    </div>
  );
}
