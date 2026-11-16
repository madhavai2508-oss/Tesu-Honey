/**
 * ─────────────────────────────────────────────────────────────
 *  DIHAT — PRODUCTS
 * ─────────────────────────────────────────────────────────────
 *  Products ab YAHAN NAHI hain — wo database mein hain aur API se aate hain.
 *
 *  Naya product add karna ho ya price badalna ho to admin portal se karo.
 *  Deploy karne ki zarurat nahi. Fetch karne ka tareeka: `src/lib/api.ts`.
 *
 *  Is file mein sirf do cheezein bachi hain jo poori site use karti hai:
 *  Product ka type, aur price dikhane ka format.
 * ─────────────────────────────────────────────────────────────
 */

import type { ApiProduct } from "@/lib/api";

/**
 * Product ka shape API se aata hai. Alag se dobara likhne ki zarurat nahi —
 * ek hi jagah define ho to dono kabhi alag nahi honge.
 */
export type Product = ApiProduct;

/** ₹1,234 format. Price 0 ka matlab "abhi set nahi hua" — tab "—" dikhta hai. */
export function formatPrice(rupees: number): string {
  if (!rupees) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(rupees);
}
