"use client";

import { Media } from "@/components/media";
import { formatPrice } from "@/content/products";
import { commerce } from "@/content/site";
import {
  describeLine,
  lineId,
  lineImage,
  linePrice,
  type CartLine,
} from "@/lib/cart-types";
import { shippingFor } from "@/lib/order";
import { cn } from "@/lib/utils";

/**
 * Order ka poora hisaab — har item, uski photo, quantity aur daam,
 * phir subtotal / shipping / total.
 *
 * Cart aur checkout dono yahi component use karte hain, isliye dono jagah
 * hisaab ek jaisa dikhta hai. Numbers wahi function se aate hain jo server
 * pe bhi chalta hai (`shippingFor`), to client aur server kabhi alag nahi
 * bolenge.
 */
export function OrderSummary({
  lines,
  subtotal,
  heading,
  className,
}: {
  lines: CartLine[];
  subtotal: number;
  heading?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      {heading && <h2 className="text-h4">{heading}</h2>}

      <ul className={cn("divide-y divide-black/10", heading && "mt-8")}>
        {lines.map((line) => {
          const { title, subtitle } = describeLine(line);
          return (
            <li key={lineId(line)} className="flex items-center gap-4 py-4">
              <div className="relative aspect-square w-16 shrink-0">
                <Media
                  src={lineImage(line)}
                  alt={title}
                  fill
                  sizes="64px"
                  className="object-contain"
                />
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-body">{title}</p>
                {subtitle && (
                  <p className="mt-0.5 text-body-sm opacity-60">{subtitle}</p>
                )}
                <p className="mt-0.5 text-body-sm opacity-60">
                  Qty {line.qty}
                </p>
              </div>

              <p className="text-meta whitespace-nowrap">
                {formatPrice(linePrice(line) * line.qty)}
              </p>
            </li>
          );
        })}
      </ul>

      <OrderTotals subtotal={subtotal} className="mt-6" />
    </div>
  );
}

/**
 * Sirf hisaab — subtotal, shipping, total.
 * Cart page ye akela use karta hai, kyunki wahan items pehle se list hain
 * (quantity aur remove ke saath), to unhe dobara dikhane ka koi matlab nahi.
 */
export function OrderTotals({
  subtotal,
  className,
}: {
  subtotal: number;
  className?: string;
}) {
  const shipping = shippingFor(subtotal);
  const total = subtotal + shipping;

  const awayFromFreeShipping =
    commerce.freeShippingAbove !== null && shipping > 0
      ? commerce.freeShippingAbove - subtotal
      : 0;

  return (
    <dl className={cn("space-y-3 border-t border-black/10 pt-6", className)}>
      <Row label="Subtotal" value={formatPrice(subtotal)} />
      <Row
        label="Shipping"
        value={shipping === 0 ? "Free" : formatPrice(shipping)}
      />
      {awayFromFreeShipping > 0 && (
        <p className="text-body-sm opacity-60">
          Add {formatPrice(awayFromFreeShipping)} more for free shipping.
        </p>
      )}
      <Row
        label="Total"
        value={formatPrice(total)}
        className="border-t border-black/10 pt-3 text-h4"
      />
    </dl>
  );
}

function Row({
  label,
  value,
  className,
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className={cn("flex justify-between text-body", className)}>
      <dt>{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
