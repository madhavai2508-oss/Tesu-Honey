import { formatPrice } from "@/content/products";

/**
 * ─────────────────────────────────────────────────────────────
 *  PRICE — one component for the whole site
 * ─────────────────────────────────────────────────────────────
 *  The honey card, the gift picker and the cart suggestions all show
 *  a price. Each of them used to call `formatPrice(...)` on its own,
 *  and none of them showed the struck-through price at all.
 *
 *      ₹599   ₹399   [33% off]
 *
 *  TWO RULES:
 *
 *  1. If there is no `compareAt` — or it is not above the selling
 *     price — only the selling price is printed. No strike-through,
 *     no tag. Showing a saving that never existed is dishonest, and
 *     legal metrology rules are clear on this: the struck-through
 *     price must be one the product was genuinely sold at.
 *
 *  2. The percentage is computed from the server's numbers, never
 *     written down anywhere. Change the price in the admin portal and
 *     the tag corrects itself — no stale "33% off" left in a file.
 * ─────────────────────────────────────────────────────────────
 */
export function PriceTag({
  price,
  compareAt,
  size,
  className,
}: {
  price: number;
  compareAt?: number | null;
  /** "400 g" — shown where the pack size matters. The cart omits it. */
  size?: string | null;
  className?: string;
}) {
  const discounted = typeof compareAt === "number" && compareAt > price;

  // Nearest whole percent, the way the business quotes its offers:
  // ₹177 → ₹150 is 15.25%, shown as "15% off"; ₹459 → ₹390 is 15.03%, "15% off".
  const percent = discounted ? Math.round(((compareAt - price) / compareAt) * 100) : 0;

  return (
    <p className={`dn-price${className ? ` ${className}` : ""}`}>
      {discounted && (
        <span className="dn-price-was">
          {/* Spoken aloud, a bare struck-through number sounds like
              today's price — so name it for screen readers */}
          <span className="sr-only">Earlier </span>
          {formatPrice(compareAt)}
        </span>
      )}

      <span className="dn-price-now">
        {formatPrice(price)}
        {size ? ` / ${size}` : ""}
      </span>

      {discounted && <span className="dn-price-save">{percent}% off</span>}
    </p>
  );
}
