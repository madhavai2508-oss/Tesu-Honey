"use client";

import { useRef } from "react";
import Image from "next/image";
import gsap from "gsap";
import { Trash2 } from "lucide-react";

import { formatPrice } from "@/content/products";
import { prefersReducedMotion } from "../../lib/motion";
import { AnimatedNumber } from "../motion/AnimatedNumber";
import { cartVisual, type CartRowView } from "./cart-visuals";

/**
 * One cart line — photo, name and size, quantity stepper, line total.
 *
 * The same card serves every honey and every gift box: whatever is in the
 * cart is built from this, so a change here changes all of it.
 *
 * Motion answers what the shopper does: the line total counts to its new
 * value when the quantity changes, and removing a line collapses it away
 * instead of vanishing (the cart below slides up to meet it). − at 1 is
 * the same as Remove.
 */
export function CartItemRow({
  line,
  onDecrease,
  onIncrease,
  onRemove,
}: {
  line: CartRowView;
  onDecrease: () => void;
  onIncrease: () => void;
  onRemove: () => void;
}) {
  const el = useRef<HTMLLIElement>(null);
  const visual = cartVisual(line);

  /* `maxQty` comes from the SERVER — the admin's limit and the real stock,
     whichever is lower. No number of our own here. */
  const atMax = line.qty >= line.maxQty;

  const removeAnimated = () => {
    const node = el.current;
    if (!node || prefersReducedMotion()) {
      onRemove();
      return;
    }
    gsap.to(node, {
      height: 0,
      opacity: 0,
      paddingTop: 0,
      paddingBottom: 0,
      marginBottom: 0,
      borderWidth: 0,
      overflow: "hidden",
      duration: 0.38,
      ease: "power2.inOut",
      onComplete: onRemove,
    });
  };

  return (
    <li ref={el} className="sx-citem">
      <div className="sx-citem-art">
        {visual.image && (
          <Image src={visual.image} alt="" aria-hidden fill sizes="96px" className="object-contain" />
        )}
      </div>

      <div className="sx-citem-main">
        <h2 className="sx-citem-name">{line.title}</h2>
        {line.subtitle && <p className="sx-citem-sub">{line.subtitle}</p>}
        {visual.description.length > 0 && (
          <p className="sx-citem-desc">{visual.description.join(" ")}</p>
        )}
        <button
          type="button"
          className="sx-link-btn"
          aria-label={`Remove ${line.title} from cart`}
          onClick={removeAnimated}
        >
          <Trash2 size={15} strokeWidth={1.8} aria-hidden />
          Remove
        </button>
      </div>

      <div className="sx-citem-qty">
        <div className="sx-stepper" role="group" aria-label={`${line.title} quantity`}>
          <button
            type="button"
            aria-label={line.qty <= 1 ? `Remove ${line.title}` : `Decrease ${line.title} quantity`}
            onClick={() => (line.qty <= 1 ? removeAnimated() : onDecrease())}
          >
            −
          </button>
          <output aria-live="polite">{line.qty}</output>
          <button
            type="button"
            aria-label={`Increase ${line.title} quantity`}
            onClick={onIncrease}
            disabled={atMax}
            /* Say why it stopped — a dimmed button alone looks broken */
            title={atMax ? `Maximum ${line.maxQty} per order` : undefined}
          >
            +
          </button>
        </div>
      </div>

      {/* A missing price is "—", never ₹0: ₹0 would read as free */}
      <div className="sx-citem-price">
        {line.total !== null ? (
          <>
            <AnimatedNumber value={line.total} format={formatPrice} className="sx-citem-total" />
            {line.qty > 1 && line.unitPrice !== null && (
              <span className="sx-citem-each">{formatPrice(line.unitPrice)} each</span>
            )}
          </>
        ) : (
          <span className="sx-citem-total">—</span>
        )}
      </div>
    </li>
  );
}
