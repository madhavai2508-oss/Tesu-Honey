import type { BotanicalType } from "./illustrations/BotanicalIllustration";

/**
 * Chaaron honey ka data — ek hi array, chaar cards mein hardcode nahi.
 * `HoneyCollection` isi pe map karta hai.
 *
 * `image` — ASLI product photos, koi placeholder jar nahi.
 *
 * TRANSPARENT versions use hoti hain (`products/transparent/`), na ki
 * `products/*.webp`. Wajah: purani wali ka background SAFED hai (safed
 * page ke liye banayi thi), aur is cream parchment pe wo jar ke peeche
 * ek bhadda safed chaukor bana deti hai. Transparent versions
 * `scripts/make-transparent-bottles.mjs` banati hai, seedha alpha wale
 * source PNG se. Chaaron ek hi naap (603×720) ke hain, isliye har card
 * mein jar barabar dikhta hai.
 */
export type Honey = {
  slug: string;
  name: string;
  description: string;
  /** Bottle — hover/scroll pe box ke peeche se aata hai */
  image: string;
  /** Box — card ki resting state (customer ko pack hi pehle milta hai) */
  box: string;
  botanical: BotanicalType;
  href: string;
};

export const honeys: Honey[] = [
  {
    slug: "tulsi",
    name: "Tulsi Honey",
    description: "From the nectar of holy basil flowers. Aromatic, herbal and soothing.",
    image: "/images/products/transparent/tulsi-bottle.webp",
    box: "/images/products/transparent/tulsi-box.webp",
    botanical: "tulsi",
    href: "/new/shop/tulsi",
  },
  {
    slug: "acacia",
    name: "Acacia Honey",
    description: "Light, delicate and mild. Naturally sweet.",
    image: "/images/products/transparent/acacia-bottle.webp",
    box: "/images/products/transparent/acacia-box.webp",
    botanical: "acacia",
    href: "/new/shop/acacia",
  },
  {
    slug: "multifloral",
    name: "Multifloral Honey",
    description: "From a variety of wildflowers. Bold, rich and full-bodied.",
    image: "/images/products/transparent/multifloral-bottle.webp",
    box: "/images/products/transparent/multifloral-box.webp",
    botanical: "wildflower",
    href: "/new/shop/multifloral",
  },
  {
    slug: "barseem",
    name: "Barseem Honey",
    description: "Smooth, malty and nourishing. From the fields of barseem.",
    image: "/images/products/transparent/barseem-bottle.webp",
    box: "/images/products/transparent/barseem-box.webp",
    botanical: "barseem",
    href: "/new/shop/barseem",
  },
];

/** Trust strip ke chaar daave */
export const values = [
  {
    icon: "leaf",
    title: "100% Pure",
    lines: ["No additives. No shortcuts.", "Just pure honey."],
  },
  {
    icon: "hive",
    title: "Sourced Ethically",
    lines: ["Honest partnerships with", "rural beekeepers."],
  },
  {
    icon: "flower",
    title: "Raw & Unfiltered",
    lines: ["As nature intended.", "Full of goodness."],
  },
  {
    icon: "farm",
    title: "Rooted in Rural India",
    lines: ["From the forests and fields", "to your home."],
  },
] as const;
