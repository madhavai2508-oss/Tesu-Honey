import { formatPrice } from "@/content/products";
import type { PricedLine } from "@/lib/api";
import type { CartLine } from "@/lib/cart-types";
import { lineId } from "@/lib/cart-types";
import { honeyBySlug, sizeBySlug } from "../../honeys";
import { comboImage } from "../../gift-collections";

/**
 * Ek kataar ko dikhane ke liye jitna chahiye — utna hi.
 *
 * `PricedLine` seedha use nahi karte kyunki cart ko DO haalat mein
 * chalna padta hai:
 *
 *   daam mil gaya    → sab kuch server se
 *   daam nahi mila   → backend band hai. Phir bhi user ko apna saamaan
 *                      dikhna chahiye aur wo use hata/ghata sakna
 *                      chahiye. Bas daam ki jagah "—" aata hai.
 *
 * Pehle doosri haalat mein poora page ek line ke error mein badal
 * jaata tha — na saamaan, na koi raasta. Cart bhara hone ke bawajood
 * user ke paas kuch bhi karne ko nahi bachta tha.
 *
 * `price` null ka matlab: "abhi maloom nahi". ₹0 kabhi nahi dikhate —
 * wo jhooth hota, aur daam ke maamle mein jhooth sabse mehnga hai.
 */
export type CartRowView = {
  lineId: string;
  kind: "product" | "gift";
  slug?: string | null;
  slugs?: string[] | null;
  title: string;
  subtitle: string | null;
  qty: number;
  maxQty: number;
  /** null = daam abhi nahi aaya */
  price: string | null;
  /** The same prices as numbers, so totals can animate. Null with `price`. */
  total: number | null;
  unitPrice: number | null;
};

/** Server se aayi line → dikhne wali kataar */
export function rowFromPriced(line: PricedLine): CartRowView {
  return {
    lineId: line.lineId,
    kind: line.kind,
    slug: line.slug,
    slugs: line.slugs,
    title: line.title,
    subtitle: line.subtitle,
    qty: line.qty,
    maxQty: line.maxQty,
    price: formatPrice(line.lineTotal),
    total: line.lineTotal,
    unitPrice: line.unitPrice,
  };
}

/**
 * Backend band — jo browser mein pada hai usi se kataarein bana lo.
 *
 * Naam aur naap local `honeys.ts` se aate hain. `maxQty` yahan 10 hai
 * (wahi seema jo baaki UI maanta hai) — asli seema server ki hai, par
 * server hai hi nahi, aur bina seema ke `+` anant chalta rehta.
 */
export function offlineRows(lines: CartLine[]): CartRowView[] {
  return lines.map((line) => {
    if (line.kind === "product") {
      const honey = honeyBySlug(line.slug);
      return {
        lineId: lineId(line),
        kind: "product" as const,
        slug: line.slug,
        slugs: null,
        title: honey?.name ?? line.slug,
        /* Naap line ke apne slug se — pehle yahan "400 g" likha hua
           tha, jo ab har 150/250 wali line pe jhooth bolta. */
        subtitle: sizeBySlug(line.slug)?.label ?? "400 g",
        qty: line.qty,
        maxQty: 10,
        price: null,
        total: null,
        unitPrice: null,
      };
    }

    const n = line.slugs.length;
    /* Dabbe mein KAUN SI honey hai — ye subtitle mein zaroori hai.
       Pehle yahan `null` tha, to backend band hone par cart mein sirf
       "Gift Box — 1 Jar" dikhta tha. Do alag single-jar box bilkul ek
       jaise lagte the aur user ko pata hi nahi chalta ki kaun sa
       kaunsa hai — na wo tay kar paata ki kaunsa hataana hai.

       Format wahi rakha hai jo server bhejta hai ("Barseem + Tulsi"),
       taaki daam aane par kataar ki shakal na badle. */
    const contents = line.slugs.map((s) => honeyBySlug(s)?.shortName ?? s).join(" + ");

    return {
      lineId: lineId(line),
      kind: "gift" as const,
      slug: null,
      slugs: line.slugs,
      title: `Gift Box — ${n} ${n === 1 ? "Jar" : "Jars"}`,
      subtitle: contents || null,
      qty: line.qty,
      maxQty: 10,
      price: null,
      total: null,
      unitPrice: null,
    };
  });
}

/**
 * Cart line → uski photo aur do line ka vivaran.
 *
 * Server har line ke saath `imageUrl` bhejta hai, par wo PURANI safed
 * background wali photo hai (`/images/products/*.webp`). Cart page ka
 * background cream hai, to safed photo ek chaukor dabba bana deti hai.
 * Isliye photo yahan local `honeys.ts` se aati hai — wahi transparent,
 * trimmed set jo landing page use karta hai.
 *
 * Vivaran ("Light, delicate and naturally sweet.") bhi server ke paas
 * nahi hai; wo bhi `honeys.ts` mein hai.
 *
 * Jo cheez SERVER ki hai wahi server se aati hai — daam, ginti, limit,
 * naam. Ye file sirf DIKHNE wali cheezein deti hai.
 */
export type CartVisual = {
  /** Ek hi photo — DABBA, jar ya phool nahi */
  image: string | null;
  description: string[];
};



/**
 * Checkout ke order summary ki chhoti thumbnail — JAR, dabba nahi.
 *
 * Cart mein dabba dikhta hai (wahi cheez ghar pahunchti hai), par
 * checkout ki 50px thumbnail mein dabbe sab ek jaise bhoore bel-numa
 * aakaar lagte hain — Tulsi aur Barseem mein farak hi nahi dikhta.
 * Jar ka rang alag hota hai, isliye ek nazar mein pehchan aa jaati
 * hai. Reference bhi yahi dikhata hai.
 */
export function checkoutThumb(line: {
  kind: "product" | "gift";
  slug?: string | null;
  slugs?: string[] | null;
}): string | null {
  // Gift box → us combo ki apni photo, koi ek generic photo nahi
  if (line.kind !== "product") return comboImage(line.slugs ?? []);
  return sizeBySlug(line.slug)?.bottle ?? honeyBySlug(line.slug)?.bottle ?? null;
}

export function cartVisual(line: {
  kind: "product" | "gift";
  slug?: string | null;
  slugs?: string[] | null;
}): CartVisual {
  if (line.kind === "product") {
    const honey = honeyBySlug(line.slug);
    /* JAR, dabba nahi — aur usi NAAP ki jar jo line mein hai.
       Pehle yahan `honey.box` tha, us waqt ki soch ye thi ki ghar
       dabba pahunchta hai to dabba hi dikhna chahiye. Ab product hi
       dabbe ke bina bik raha hai (home card se bhi box hata diya
       gaya), isliye dabbe ki photo ab aisi cheez dikhati hai jo order
       mein hai hi nahi. Phool yahan phir bhi nahi — wo landing page
       ka sajaawat hai. */
    return {
      image: sizeBySlug(line.slug)?.bottle ?? honey?.bottle ?? null,
      description: honey?.description ?? [],
    };
  }

  /* Gift box — sirf photo, koi vivaran nahi.
     Pehle yahan andar ki honey ke naam likhte the ("Barseem,
     Multifloral"), par SERVER pehle se hi subtitle mein wahi bhejta
     hai ("Barseem + Multifloral"). Nateeja: ek hi baat do baar, do
     alag shakal mein, ek doosre ke theek neeche. Server wali line
     rehne di kyunki wahi asli bundle se banti hai. */
  return {
    image: comboImage(line.slugs ?? []),
    description: [],
  };
}
