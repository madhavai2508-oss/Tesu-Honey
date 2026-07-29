import { getProduct } from "@/content/products";
import { commerce, gifting } from "@/content/site";
import { comboImage, comboKey } from "@/lib/gifting";

/**
 * Cart mein do tarah ki lines ho sakti hain:
 *   product — ek akela jar
 *   gift    — ek gift box jisme 2 flavours hain. Ye cart mein EK line
 *             ki tarah dikhta hai, uski apni combo photo ke saath.
 *
 * Ye file jaan-bujh ke "use client" wali nahi hai — server routes bhi
 * yahi types aur helpers use karte hain.
 */

export type ProductLine = { kind: "product"; slug: string; qty: number };
export type GiftLine = { kind: "gift"; slugs: string[]; qty: number };
export type CartLine = ProductLine | GiftLine;

/** Is line ki quantity zyada se zyada kitni ho sakti hai */
export function maxQty(line: CartLine): number {
  return line.kind === "product"
    ? commerce.maxQtyPerProduct
    : commerce.maxQtyPerGiftBox;
}

/** Har line ki apni pehchaan — isi se qty badalte aur remove karte hain */
export function lineId(line: CartLine): string {
  return line.kind === "product"
    ? `p:${line.slug}`
    : `g:${comboKey(line.slugs)}`;
}

/** Ek unit ka daam (qty se guna nahi kiya hua) */
export function linePrice(line: CartLine): number {
  if (line.kind === "product") {
    return getProduct(line.slug)?.price ?? 0;
  }
  return line.slugs.reduce(
    (sum, slug) => sum + (getProduct(slug)?.price ?? 0),
    0,
  );
}

/** Line pe dikhne wali photo */
export function lineImage(line: CartLine): string {
  return line.kind === "product"
    ? (getProduct(line.slug)?.images.bottle ?? "")
    : comboImage(line.slugs);
}

/**
 * Line ko dikhane ke liye naam, subtitle aur link.
 * Cart aur checkout dono yahi use karte hain, taaki dono jagah ek jaisa dikhe.
 *
 * Gift box ek hi line ki tarah dikhta hai — apni combo photo aur
 * "Tulsi + Acacia" wale subtitle ke saath, alag-alag jars nahi.
 */
export function describeLine(line: CartLine): {
  title: string;
  subtitle: string;
  href?: string;
} {
  if (line.kind === "product") {
    const product = getProduct(line.slug);
    return {
      title: product?.name ?? line.slug,
      subtitle: product?.size ?? "",
      href: `/shop/${line.slug}`,
    };
  }

  return {
    title: gifting.cartLabel,
    subtitle: line.slugs
      .map((slug) => getProduct(slug)?.shortName ?? slug)
      .join(" + "),
  };
}

/**
 * Bahar se aayi hui (localStorage ya network) list ko saaf karta hai —
 * jo bhi line galat shape mein ho ya jiska product maujood na ho, hata deta hai.
 */
export function normalizeLines(input: unknown): CartLine[] {
  if (!Array.isArray(input)) return [];

  const clean: CartLine[] = [];

  for (const raw of input) {
    if (!raw || typeof raw !== "object") continue;

    // Jaan-bujh ke union nahi — ProductLine & GiftLine ka intersection
    // `kind` ko never bana deta hai (do alag literal types).
    const line = raw as {
      kind?: unknown;
      slug?: unknown;
      slugs?: unknown;
      qty?: unknown;
    };

    const rawQty = Math.floor(Number(line.qty) || 0);
    if (rawQty < 1) continue;

    if (line.kind === "product") {
      if (typeof line.slug !== "string") continue;
      if (!getProduct(line.slug)?.inStock) continue;
      clean.push({ kind: "product", slug: line.slug, qty: rawQty });
      continue;
    }

    if (line.kind === "gift") {
      if (!Array.isArray(line.slugs)) continue;
      const slugs = line.slugs.filter(
        (s): s is string => typeof s === "string" && !!getProduct(s)?.inStock,
      );
      if (slugs.length === 0) continue;
      clean.push({ kind: "gift", slugs, qty: rawQty });
    }
  }

  // Ek hi line do baar aa gayi ho to unhe jod do
  const merged = new Map<string, CartLine>();
  for (const line of clean) {
    const id = lineId(line);
    const existing = merged.get(id);
    if (existing) existing.qty += line.qty;
    else merged.set(id, line);
  }

  // Quantity limit SABSE AAKHIR mein lagti hai — jodne ke baad, taaki
  // do lines milkar limit paar na kar jaayein.
  for (const line of merged.values()) {
    line.qty = Math.min(line.qty, maxQty(line));
  }

  return [...merged.values()];
}
