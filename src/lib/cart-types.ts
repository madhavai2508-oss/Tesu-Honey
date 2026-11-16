/**
 * Cart mein do tarah ki lines ho sakti hain:
 *   product — ek akela jar
 *   gift    — ek gift box jisme 2 flavours hain. Ye cart mein EK line
 *             ki tarah dikhta hai, uski apni combo photo ke saath.
 *
 * ZAROORI: is file mein ab koi PRICE ya STOCK ka hisaab nahi hai.
 *
 * Pehle yahan `linePrice()` aur `describeLine()` the, jo `products.ts` se
 * daam padhte the. Matlab daam browser ke bundle mein tha — jise koi bhi
 * badal sakta tha. Ab cart sirf ye yaad rakhta hai ki user ne KYA maanga,
 * aur daam, naam, photo, limit — sab server se aate hain
 * (`/api/cart/price`, dekho `lib/api.ts`).
 *
 * Isliye ye file ab sirf "shape" sambhalti hai.
 */

export type ProductLine = { kind: "product"; slug: string; qty: number };
export type GiftLine = { kind: "gift"; slugs: string[]; qty: number };
export type CartLine = ProductLine | GiftLine;

/**
 * Chune hue products se ek stable key — order maayne nahi rakhta.
 * Tulsi+Acacia aur Acacia+Tulsi, dono ki ek hi key banti hai.
 *
 * Server pe bhi bilkul yahi logic hai (Bundle.BuildKey), isliye dono taraf
 * ek hi gift box mein badalte hain. Ise badlo to wahan bhi badalna padega.
 */
export function comboKey(slugs: string[]): string {
  return [...slugs]
    .map((s) => s.trim().toLowerCase())
    .filter((s) => s.length > 0)
    .sort()
    .join("-");
}

/** Har line ki apni pehchaan — isi se qty badalte aur remove karte hain */
export function lineId(line: CartLine): string {
  return line.kind === "product"
    ? `p:${line.slug}`
    : `g:${comboKey(line.slugs)}`;
}

/**
 * localStorage se aayi list ko saaf karta hai.
 *
 * Yahan sirf SHAPE check hota hai — "kya ye line dhang ki dikhti hai".
 * Product asli mein maujood hai ya nahi, stock hai ya nahi, quantity limit
 * se zyada to nahi — ye sab server decide karta hai, kyunki client ka
 * jawab par bharosa nahi kiya jaa sakta.
 */
export function normalizeLines(input: unknown): CartLine[] {
  if (!Array.isArray(input)) return [];

  const clean: CartLine[] = [];

  for (const raw of input) {
    if (!raw || typeof raw !== "object") continue;

    const line = raw as {
      kind?: unknown;
      slug?: unknown;
      slugs?: unknown;
      qty?: unknown;
    };

    const qty = Math.floor(Number(line.qty) || 0);
    if (qty < 1) continue;

    if (line.kind === "product" && typeof line.slug === "string" && line.slug) {
      clean.push({ kind: "product", slug: line.slug, qty });
      continue;
    }

    if (line.kind === "gift" && Array.isArray(line.slugs)) {
      const slugs = line.slugs.filter(
        (s): s is string => typeof s === "string" && s.length > 0,
      );
      if (slugs.length > 0) clean.push({ kind: "gift", slugs, qty });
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

  return [...merged.values()];
}
