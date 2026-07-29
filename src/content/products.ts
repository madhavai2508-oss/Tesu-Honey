/**
 * ─────────────────────────────────────────────────────────────
 *  TESU — PRODUCTS
 * ─────────────────────────────────────────────────────────────
 *  Naya product add karna ho to bas is list mein ek object daal do.
 *  Shop page, homepage, gifting section — sab apne aap update ho jaayenge.
 *
 *  price: RUPEES mein, poora number (paise nahi).
 *         Example: 300 ka matlab ₹300. Payment ke time *100 ho jaata hai.
 *         0 rakhoge to site pe "—" dikhega (matlab price abhi set nahi hai).
 *
 *  images: har product ki DO photo chahiye —
 *          box    = packaging / dabba
 *          bottle = andar wali bottle
 *          Desktop pe box dikhta hai aur hover karte hi bottle aa jaata hai.
 *          Mobile/tab pe scroll ke saath box upar se bottle mein badalta hai.
 * ─────────────────────────────────────────────────────────────
 */

export type Product = {
  /** URL mein aane wala naam — sirf lowercase aur hyphen. Ise baad mein mat badalna. */
  slug: string;
  /** Poora naam, jaise "Tulsi Honey" */
  name: string;
  /** Chhota naam, gifting ke tags ke liye — jaise "Tulsi" */
  shortName: string;
  /** Rupees mein. 0 = abhi set nahi hua. */
  price: number;
  /** Product card pe dikhne wali ek line */
  shortDescription: string;
  /** Product page pe dikhne wale paragraphs */
  description: string[];
  images: {
    /** Packaging / box ki photo — pehle yahi dikhti hai */
    box: string;
    /** Bottle ki photo — hover ya scroll pe aati hai */
    bottle: string;
  };
  /** Weight / quantity. Khaali chhod sakte ho. */
  size?: string;
  inStock: boolean;
  /**
   * Optional. Set karoge to shop grid mein price ke neeche
   * "Only 5 available" jaisi line dikhegi. Na set karo to kuch nahi dikhta.
   */
  stockLeft?: number;
};

/**
 * Neeche ki descriptions bottle ke label se li gayi hain (RAW, SINGLE ORIGIN,
 * 100% Natural, No Added Sugar, Unfiltered, Sustainably Sourced).
 * Ye draft hain — apne shabdon mein badal sakte ho.
 */
export const products: Product[] = [
  {
    slug: "tulsi",
    name: "Tulsi Honey",
    shortName: "Tulsi",
    price: 800,
    shortDescription: "Raw, unfiltered single-origin honey from tulsi blossoms.",
    description: [
      "Single origin, raw and unfiltered — exactly as it comes from the hive.",
      "100% natural. No added sugar. Sustainably sourced.",
    ],
    images: {
      box: "/images/products/tulsi-box.webp",
      bottle: "/images/products/tulsi-bottle.webp",
    },
    size: "250 g",
    inStock: true,
  },
  {
    slug: "acacia",
    name: "Acacia Honey",
    shortName: "Acacia",
    price: 800,
    shortDescription:
      "Raw, unfiltered single-origin honey from acacia blossoms.",
    description: [
      "Single origin, raw and unfiltered — exactly as it comes from the hive.",
      "100% natural. No added sugar. Sustainably sourced.",
    ],
    images: {
      box: "/images/products/acacia-box.webp",
      bottle: "/images/products/acacia-bottle.webp",
    },
    size: "250 g",
    inStock: true,
  },
  {
    slug: "multifloral",
    name: "Multifloral Honey",
    shortName: "Multifloral",
    price: 800,
    shortDescription:
      "Raw, unfiltered honey gathered from many forest blossoms.",
    description: [
      "Raw and unfiltered — exactly as it comes from the hive.",
      "100% natural. No added sugar. Sustainably sourced.",
    ],
    images: {
      box: "/images/products/multifloral-box.webp",
      bottle: "/images/products/multifloral-bottle.webp",
    },
    size: "250 g",
    inStock: true,
  },
  {
    slug: "barseem",
    name: "Barseem Honey",
    shortName: "Barseem",
    price: 800,
    shortDescription:
      "Raw, unfiltered single-origin honey from barseem blossoms.",
    description: [
      "Single origin, raw and unfiltered — exactly as it comes from the hive.",
      "100% natural. No added sugar. Sustainably sourced.",
    ],
    images: {
      box: "/images/products/barseem-box.webp",
      bottle: "/images/products/barseem-bottle.webp",
    },
    size: "250 g",
    inStock: true,
  },
];

export function getProduct(slug: string): Product | undefined {
  return products.find((p) => p.slug === slug);
}

/** ₹1,234 format. Price 0 ka matlab "abhi set nahi hua" — tab "—" dikhta hai. */
export function formatPrice(rupees: number): string {
  if (!rupees) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 0,
  }).format(rupees);
}
