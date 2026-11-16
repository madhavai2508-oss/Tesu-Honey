"use client";

import { useEffect, useState } from "react";
import { Check, Truck } from "lucide-react";

import { formatPrice } from "@/content/products";
import type { PricedCart } from "@/lib/api";

/**
 * "Add ₹700 more for free shipping" with a bar that fills as the cart
 * grows. Shows only when the store has a free-shipping threshold and the
 * order is not a bulk quotation. Every number is the server's: the
 * threshold comes with the priced cart and the progress is measured on
 * the same figure the server will test (goods after any discount).
 */
export function FreeShippingBar({ cart }: { cart: PricedCart | null }) {
  const threshold = cart?.rules.freeShippingAbove ?? null;
  const goods = cart ? cart.subtotal - (cart.discount ?? 0) : 0;
  const target = threshold && threshold > 0 ? Math.min(100, (goods / threshold) * 100) : 0;

  /* Starts empty and moves to the real value on the next frame, so the
     bar fills on arrival instead of appearing already full (the width
     transition is in cart.css). */
  const [pct, setPct] = useState(0);
  useEffect(() => {
    const frame = requestAnimationFrame(() => setPct(target));
    return () => cancelAnimationFrame(frame);
  }, [target]);

  if (!cart || !threshold || cart.needsQuotation) return null;

  const unlocked = goods >= threshold;

  return (
    <div className={`sx-freeship${unlocked ? " is-unlocked" : ""}`} role="status">
      <span className="sx-freeship-icon" aria-hidden>
        {unlocked ? <Check size={18} strokeWidth={2.4} /> : <Truck size={18} strokeWidth={1.8} />}
      </span>
      <div className="sx-freeship-body">
        <p className="sx-freeship-text">
          {unlocked ? (
            <>You&rsquo;ve unlocked <strong>free shipping</strong>.</>
          ) : (
            <>
              Add <strong>{formatPrice(Math.ceil(threshold - goods))}</strong> more for{" "}
              <strong>free shipping</strong>.
            </>
          )}
        </p>
        <div className="sx-freeship-track" aria-hidden>
          <span style={{ width: `${pct}%` }} />
        </div>
      </div>
    </div>
  );
}
