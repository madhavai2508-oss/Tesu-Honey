"use client";

import { Media } from "@/components/media";
import { formatPrice } from "@/content/products";
import type { PricedCart, PricedLine } from "@/lib/api";
import { cn } from "@/lib/utils";

/**
 * Order ka poora hisaab — har item, uski photo, quantity aur daam,
 * phir subtotal / shipping / total.
 *
 * Saare numbers server se aaye hue hain (`/api/cart/price`). Pehle ye hisaab
 * yahin browser mein hota tha; ab wahi engine chalta hai jo order banate waqt
 * chalta hai, isliye jo yahan dikhta hai wahi charge hota hai.
 */
export function OrderSummary({
  cart,
  heading,
  className,
}: {
  cart: PricedCart;
  heading?: string;
  className?: string;
}) {
  return (
    <div className={className}>
      {heading && <h2 className="text-h4">{heading}</h2>}

      <ul className={cn("divide-y divide-black/10", heading && "mt-8")}>
        {cart.lines.map((line) => (
          <li key={line.lineId} className="flex items-center gap-4 py-4">
            <div className="relative aspect-square w-16 shrink-0">
              <Media
                src={line.imageUrl ?? ""}
                alt={line.title}
                fill
                sizes="64px"
                className="object-contain"
              />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-body">{line.title}</p>
              {line.subtitle && (
                <p className="mt-0.5 text-body-sm opacity-60">{line.subtitle}</p>
              )}
              <p className="mt-0.5 text-body-sm opacity-60">Qty {line.qty}</p>
            </div>

            <p className="text-meta whitespace-nowrap">
              {formatPrice(line.lineTotal)}
            </p>
          </li>
        ))}
      </ul>

      <OrderTotals cart={cart} className="mt-6" />
    </div>
  );
}

/**
 * Sirf hisaab — subtotal, shipping, total.
 * Cart page ye akela use karta hai, kyunki wahan items pehle se list hain
 * (quantity aur remove ke saath), to unhe dobara dikhane ka koi matlab nahi.
 */
export function OrderTotals({
  cart,
  className,
}: {
  cart: PricedCart;
  className?: string;
}) {
  // Free shipping ki limit bhi server se aati hai (admin settings), isliye
  // "itna aur add karo" wali line hamesha asli rule ke hisaab se dikhti hai.
  const awayFromFreeShipping =
    cart.rules.freeShippingAbove !== null && cart.shipping > 0
      ? cart.rules.freeShippingAbove - cart.subtotal
      : 0;

  return (
    <dl className={cn("space-y-3 border-t border-black/10 pt-6", className)}>
      <Row label="Subtotal" value={formatPrice(cart.subtotal)} />

      {cart.discount > 0 && (
        <Row label="Discount" value={`− ${formatPrice(cart.discount)}`} />
      )}

      <Row
        label="Shipping"
        value={cart.shipping === 0 ? "Free" : formatPrice(cart.shipping)}
      />

      {awayFromFreeShipping > 0 && (
        <p className="text-body-sm opacity-60">
          Add {formatPrice(awayFromFreeShipping)} more for free shipping.
        </p>
      )}

      <Row
        label="Total"
        value={formatPrice(cart.total)}
        className="border-t border-black/10 pt-3 text-h4"
      />

      {/* GST daam ke andar hi hai — customer ko extra kuch nahi dena.
          Ye line sirf iske liye hai ki bill saaf rahe. */}
      {cart.tax.total > 0 && (
        <p className="text-body-sm opacity-50">
          Inclusive of {formatPrice(cart.tax.total)} GST
        </p>
      )}
    </dl>
  );
}

/** Cart ne kuch badla ho to user ko batao — chupke se badalna theek nahi */
export function CartNotices({
  notices,
  className,
}: {
  notices: string[];
  className?: string;
}) {
  if (notices.length === 0) return null;

  return (
    <ul
      role="status"
      className={cn(
        "rounded-[6.8px] border border-brand/40 bg-brand-tint px-5 py-4",
        className,
      )}
    >
      {notices.map((notice) => (
        <li key={notice} className="text-body-sm">
          {notice}
        </li>
      ))}
    </ul>
  );
}

export type { PricedLine };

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
