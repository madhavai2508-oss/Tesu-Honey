import { getProduct } from "@/content/products";
import { commerce, gifting } from "@/content/site";
import { linePrice, normalizeLines, type CartLine } from "@/lib/cart-types";

export type OrderTotals = {
  lines: { label: string; qty: number; unitPrice: number; total: number }[];
  subtotal: number;
  shipping: number;
  total: number;
};

/** Line ka naam jo Razorpay ke notes aur order summary mein jaata hai */
function labelFor(line: CartLine): string {
  if (line.kind === "product") {
    return getProduct(line.slug)?.name ?? line.slug;
  }
  const names = line.slugs
    .map((slug) => getProduct(slug)?.shortName ?? slug)
    .join(" + ");
  return `${gifting.cartLabel} (${names})`;
}

/**
 * Subtotal ke hisaab se shipping.
 * Ek hi jagah likha hai taaki cart, checkout aur server — teenon ka
 * hisaab hamesha ek jaisa rahe.
 */
export function shippingFor(subtotal: number): number {
  if (subtotal <= 0) return 0;
  if (
    commerce.freeShippingAbove !== null &&
    subtotal >= commerce.freeShippingAbove
  ) {
    return 0;
  }
  return commerce.shippingFlat;
}

/**
 * Order ka total HAMESHA server pe products.ts se calculate hota hai.
 * Client se aaya hua price kabhi trust nahi karte — warna koi bhi
 * browser mein price badal ke sasta order kar sakta hai.
 */
export function calculateTotals(input: unknown): OrderTotals {
  const lines = normalizeLines(input).map((line) => {
    const unitPrice = linePrice(line);
    return {
      label: labelFor(line),
      qty: line.qty,
      unitPrice,
      total: unitPrice * line.qty,
    };
  });

  const subtotal = lines.reduce((sum, l) => sum + l.total, 0);
  const shipping = shippingFor(subtotal);

  return { lines, subtotal, shipping, total: subtotal + shipping };
}

/** Razorpay paise mein amount leta hai, rupees mein nahi. */
export function toPaise(rupees: number): number {
  return Math.round(rupees * 100);
}
