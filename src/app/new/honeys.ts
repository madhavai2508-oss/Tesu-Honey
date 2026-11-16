/**
 * Chaaron honey ka data — ek hi jagah, chaar cards mein hardcode nahi.
 * `HoneyProductGrid` isi pe map karta hai.
 *
 * ASSETS — sab user ke apne, koi generated nahi:
 *   bottle → `P:\Websites\Dihat\new images\Dihat <size>g <Variety>.png`
 *            (transparent WebP: `scripts/make-transparent-jars.mjs`)
 *   flower → `P:\Dihat\assets\* flower.png`
 *            (WebP mein laayi: `scripts/import-brand-assets.mjs`)
 *
 * Mapping galat na ho — har honey ke saath uska APNA phool:
 *   tulsi → tulsi, acacia → acacia, multifloral → multifloral,
 *   barseem → barseem.
 *
 * ── TEEN NAAP ──────────────────────────────────────────────
 * Har honey teen naap mein aati hai: 125 g, 225 g, 400 g. Card pe
 * chaar hi tile rehti hain; naap card ke andar chuni jaati hai aur
 * photo + daam dono badal jaate hain.
 *
 * SLUG KA NIYAM — 400 g ka slug SAADA hai (`tulsi`), suffix wala nahi.
 * Wajah: wahi ek product abhi live hai, uspe purane order aur cart
 * tike hue hain. Live slug badalna purane record se rishta tod deta,
 * isliye naye 125/225 ko hi suffix mila (`tulsi-125g`).
 *
 * Daam yahan NAHI hai — wo hamesha server se aata hai (`/api/cart/price`
 * aur catalog). Jis naap ka backend pe product nahi bana, uska daam
 * null aata hai aur card us naap ko chun-ne hi nahi deta.
 */
export type HoneySize = {
  /** Backend ka product slug — daam aur cart dono isi se chalte hain */
  slug: string;
  /** "125 g" — tile pe yahi likha jaata hai */
  label: string;
  /** Is naap ki apni photo */
  bottle: string;
};

export type Honey = {
  /** 400 g ka slug. Cart ki suggestions aur gift popup abhi bhi isi se
      honey dhoondhte hain, isliye ye top level pe rehta hai. */
  slug: string;
  name: string;
  /** Sirf variety ka naam, bina "Honey" ke — gift popup ki tang do-kaatar
      grid mein "Multifloral Honey" do line le leta tha */
  shortName: string;
  /** Do line mein tootta hai, reference jaisa */
  description: string[];
  /** Ab home ke card pe NAHI aata. Cart ki suggestions aur gift popup
      isi se box ki photo lete hain. */
  box: string;
  /** Card ki shuruaati photo (400 g) — bina hover ke seedhe dikhti hai. */
  bottle: string;
  flower: string;
  /** Chhoti se badi — card pe isi kram mein tile banti hain. */
  sizes: HoneySize[];
};

const jar = (slug: string, size: string) =>
  `/images/products/transparent/${slug}-${size}-bottle.webp`;

/** Teenon naap ek jaise bante hain, bas 400 g ka slug saada rehta hai. */
function sizesFor(slug: string): HoneySize[] {
  return [
    { slug: `${slug}-125g`, label: "125 g", bottle: jar(slug, "125g") },
    { slug: `${slug}-225g`, label: "225 g", bottle: jar(slug, "225g") },
    { slug, label: "400 g", bottle: jar(slug, "400g") },
  ];
}

export const honeys: Honey[] = [
  {
    slug: "tulsi",
    name: "Tulsi Honey",
    shortName: "Tulsi",
    description: ["Aromatic, herbal", "and soothing."],
    box: "/images/products/transparent/tulsi-box.webp",
    bottle: jar("tulsi", "400g"),
    flower: "/images/art/flowers/tulsi.webp",
    sizes: sizesFor("tulsi"),
  },
  {
    slug: "acacia",
    name: "Acacia Honey",
    shortName: "Acacia",
    description: ["Light, delicate", "and naturally sweet."],
    box: "/images/products/transparent/acacia-box.webp",
    bottle: jar("acacia", "400g"),
    flower: "/images/art/flowers/acacia.webp",
    sizes: sizesFor("acacia"),
  },
  {
    slug: "multifloral",
    name: "Multifloral Honey",
    shortName: "Multifloral",
    description: ["Bold, rich and", "full-bodied."],
    box: "/images/products/transparent/multifloral-box.webp",
    bottle: jar("multifloral", "400g"),
    flower: "/images/art/flowers/multifloral.webp",
    sizes: sizesFor("multifloral"),
  },
  {
    slug: "barseem",
    name: "Barseem Honey",
    shortName: "Barseem",
    description: ["Smooth, malty and", "nourishing."],
    box: "/images/products/transparent/barseem-box.webp",
    bottle: jar("barseem", "400g"),
    flower: "/images/art/flowers/barseem.webp",
    sizes: sizesFor("barseem"),
  },
];

/**
 * Kisi bhi slug se uski honey — 400 g wala saada slug ho ya `-125g`
 * wala suffix wala.
 *
 * Ye ZAROORI hai: cart line mein wahi slug jaata hai jo chuni gayi naap
 * ka hai. Seedha `h.slug === line.slug` dhoondhne se `tulsi-125g` kisi
 * se match hi nahi karta tha, aur cart mein us line ki na photo aati
 * thi na vivaran.
 */
export function honeyBySlug(slug: string | null | undefined): Honey | undefined {
  if (!slug) return undefined;
  return honeys.find((h) => h.slug === slug || h.sizes.some((s) => s.slug === slug));
}

/** Us slug ki apni naap — cart mein usi naap ki jar dikhane ke liye. */
export function sizeBySlug(slug: string | null | undefined): HoneySize | undefined {
  if (!slug) return undefined;
  for (const h of honeys) {
    const found = h.sizes.find((s) => s.slug === slug);
    if (found) return found;
  }
  return undefined;
}
