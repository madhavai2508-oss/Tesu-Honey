"use client";

import { useEffect, useState } from "react";
import Image from "next/image";

import { formatPrice } from "@/content/products";
import { PriceTag } from "../PriceTag";
import { Stagger } from "../motion/Stagger";
import { flyToCart } from "../../lib/motion";
import { api } from "@/lib/api";
import { useCart } from "@/lib/cart-store";
import { track } from "@/lib/track";
import { honeys, type Honey } from "../../honeys";
import { availableGiftSizes, giftPacks, type GiftPack, type GiftPrice } from "../../gift-collections";
import { GiftPackDialog } from "../gifts/GiftPackDialog";

/**
 * ─────────────────────────────────────────────────────────────
 *  Cart list ke neeche ka sujhaav section
 * ─────────────────────────────────────────────────────────────
 *  Ek hi kataar mein DONO cheezein milti-julti hain: akeli jar aur
 *  gift box. Pehle ye do alag roop the (pehle sirf jar, sab khatam
 *  hone par sirf gift). Ek hi kataar behtar hai — customer ko dono
 *  raaste ek saath dikhte hain, aur "sasta ya tohfa" ka faisla wahin
 *  ho jaata hai.
 *
 *  Teen niyam:
 *
 *  1. JAR pehle wo jo cart mein nahi hai. Gift box ke ANDAR wali jar
 *     bhi "cart mein hai" gini jaati hai — 4-jar box wale ko "tulsi
 *     try karo" dikhana bewakoofi hoti. Chaaron aa chuki hon to phir
 *     saari jar dikha dete hain (honey dobara mangwana aam baat hai).
 *
 *  2. SAARE gift combo nahi — sirf DO. Chaar box ek saath dikhane se
 *     ye section apne aap mein ek catalogue ban jaata hai aur cart ka
 *     asli kaam ("proceed to checkout") peeche chala jaata hai.
 *
 *  3. Kataar ka kram BADALTA rehta hai. Fixed kram mein wahi teen-chaar
 *     cheezein hamesha upar rehti aur baaki kabhi nazar hi nahi aati.
 *
 *  Kram ek hi baar tay hota hai (`useState` ka initialiser nahi, ek
 *  effect) — har render pe dobara shuffle karte to "Add to cart"
 *  dabate hi cards ungli ke neeche se khisak jaate.
 */

type Suggestion =
  | { id: string; kind: "single"; honey: Honey }
  | { id: string; kind: "gift"; pack: GiftPack };

/** Fisher–Yates — jagah pe, bina copy banaye */
function shuffled<T>(input: T[]): T[] {
  const a = [...input];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Ek kataar mein itne se zyada nahi — warna ye cart pe haavi ho jaata hai */
const MAX_CARDS = 4;
/** Chaar mein se sirf itne gift box */
const MAX_GIFTS = 2;

export function CartSuggestions() {
  const { lines, addProduct } = useCart();
  const [products, setProducts] = useState<GiftPrice[]>([]);
  /** Box sizes that can be bought; null = unknown, suggest all as before */
  const [giftSizes, setGiftSizes] = useState<number[] | null>(null);
  const [items, setItems] = useState<Suggestion[] | null>(null);
  const [added, setAdded] = useState<string | null>(null);
  const [pack, setPack] = useState<GiftPack | null>(null);

  useEffect(() => {
    let cancelled = false;
    // Boxes that are sold out must not be suggested; if they cannot be read, suggest all
    Promise.all([api.products(), api.bundles().catch(() => null)])
      .then(([list, bundles]) => {
        if (cancelled) return;
        setGiftSizes(availableGiftSizes(bundles));
        setProducts(
          list.map((p) => ({
            slug: p.slug,
            price: p.price,
            size: p.size,
            compareAt: p.compareAtPrice,
          })),
        );
      })
      // Backend band — section bas nahi dikhega. Cart ka asli kaam
      // (saamaan dekhna, hataana) isse rukna nahi chahiye.
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  /* Kataar ek BAAR banti hai, jab daam aa jaate hain. Uske baad cart
     badalne se ye dobara nahi banti — jo card abhi user ke saamne hai
     wo waheen rehta hai. */
  useEffect(() => {
    if (products.length === 0 || items !== null) return;

    const inCart = new Set<string>();
    for (const line of lines) {
      if (line.kind === "product") inCart.add(line.slug);
      else line.slugs.forEach((s) => inCart.add(s));
    }

    const priced = honeys.filter((h) => products.some((p) => p.slug === h.slug));
    const untried = priced.filter((h) => !inCart.has(h.slug));
    // Sab cart mein aa chuki hain to bhi jar dikhao — dobara mangwana aam hai
    const singles = untried.length > 0 ? untried : priced;

    const picked: Suggestion[] = [
      ...shuffled(singles).map((h) => ({ id: `s:${h.slug}`, kind: "single" as const, honey: h })),
      ...shuffled(giftPacks.filter((p) => giftSizes === null || giftSizes.includes(p.size)))
        .slice(0, MAX_GIFTS)
        .map((p) => ({ id: `g:${p.key}`, kind: "gift" as const, pack: p })),
    ];

    // eslint-disable-next-line react-hooks/set-state-in-effect -- ek hi baar, daam aane par
    setItems(shuffled(picked).slice(0, MAX_CARDS));
  }, [products, giftSizes, lines, items]);

  if (!items || items.length === 0) return null;

  const priceOf = (slug: string) => products.find((p) => p.slug === slug);
  const cheapest = Math.min(...products.map((p) => p.price));

  return (
    <section className="dn-shop sx-sugg">
      <h2 className="sx-sugg-title">Complete your order</h2>
      <p className="sx-sugg-sub">Another jar from the same forests, or a box worth gifting.</p>

      <Stagger as="ul" className="sx-sugg-row" gap={0.07}>
        {items.map((item) =>
          item.kind === "single" ? (
            <li key={item.id} className="sx-sugg-card">
              <div className="sx-sugg-art">
                <Image src={item.honey.box} alt="" aria-hidden fill sizes="120px" className="object-contain" />
              </div>
              <h3 className="sx-sugg-name">{item.honey.shortName}</h3>
              {(() => {
                const info = priceOf(item.honey.slug)!;
                return (
                  <PriceTag
                    price={info.price}
                    compareAt={info.compareAt}
                    size={info.size}
                    className="sx-sugg-price"
                  />
                );
              })()}
              <button
                type="button"
                onClick={(e) => {
                  addProduct(item.honey.slug, 1);
                  track({ eventType: "add_to_cart", slug: item.honey.slug, qty: 1 });
                  flyToCart(e.currentTarget.closest("li")?.querySelector("img") ?? null);
                  setAdded(item.id);
                  window.setTimeout(() => setAdded(null), 1600);
                }}
                className={`sx-btn sx-btn-block ${added === item.id ? "sx-btn-primary is-done" : "sx-btn-ghost"}`}
              >
                {added === item.id ? "Added" : "Add to cart"}
              </button>
            </li>
          ) : (
            <li key={item.id} className="sx-sugg-card">
              <div className="sx-sugg-art">
                <Image src={item.pack.image} alt="" aria-hidden fill sizes="120px" className="object-contain" />
              </div>
              <h3 className="sx-sugg-name">{item.pack.name}</h3>
              {/* "from": the real price depends on the honeys chosen; this
                  is the cheapest combination */}
              <p className="sx-sugg-price">from {formatPrice(cheapest * item.pack.size)}</p>
              <button type="button" onClick={() => setPack(item.pack)} className="sx-btn sx-btn-ghost sx-btn-block">
                Choose honeys
              </button>
            </li>
          ),
        )}
      </Stagger>

      {/* Wahi popup jo landing page pe hai — dobara nahi banaya */}
      {pack && (
        <GiftPackDialog pack={pack} prices={products} mode="cart" onClose={() => setPack(null)} />
      )}
    </section>
  );
}
