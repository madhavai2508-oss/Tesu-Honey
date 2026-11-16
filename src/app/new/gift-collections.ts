import type { ApiBundle } from "@/lib/api";
import { honeys, type Honey } from "./honeys";

/**
 * GIFT COLLECTIONS — chaar gift box, sirf naap ka farq.
 *
 * Ye "Our Honeys" section ka hi doosra roop hai: wahi card, wahi grid,
 * wahi mobile slider. Farq bas itna ki yahan customer ek DABBA khareedta
 * hai aur khud chunta hai ki usme kaunsi honey jaayegi.
 *
 *   1 jar  → koi ek
 *   2 jars → koi do
 *   3 jars → koi teen
 *   4 jars → chaaron (yahi "choose all" hai)
 *
 * Ek dabbe mein ek honey DO baar nahi aati. Isliye har naap ke liye
 * kitne combination ban sakte hain, ye pehle se tay hai:
 * 4, 6, 4, 1 — kul 15. Yahi 15 bundles database mein seed hain
 * (`0017_GiftCollections.sql`). Paanchvi honey aane par dono jagah
 * badalna padega.
 *
 * DAAM yahan JAAN-BUJH KE nahi hai. Cart sirf ye yaad rakhta hai ki
 * user ne kya maanga; daam server se aata hai (`/api/cart/price`).
 * Agar daam yahan hota to wo browser ke bundle mein hota — matlab koi
 * bhi badal sakta tha. Dekho `lib/cart-types.ts` ka note.
 */
export type GiftPack = {
  /** URL/DOM ke liye pehchaan — bundle key NAHI (wo chune hue slugs se banti hai) */
  key: string;
  /** Dabbe mein kitni jar — popup mein itni hi chunni padengi */
  size: 1 | 2 | 3 | 4;
  name: string;
  /** Do line mein tootta hai, honey card jaisa */
  description: string[];
  /** Filhaal chaaron ki EK hi photo — user ne yahi kaha. Alag photos
      aane par sirf yahi line badlegi. */
  image: string;
};

/**
 * Popup mein har honey ke saath dikhne wala daam.
 *
 * Ye server se aata hai (`api.products()`, landing page pe `safeRead`
 * ke saath), yahan hardcode NAHI hai — wahi wajah jo `cart-types.ts`
 * mein likhi hai: browser mein rakha daam badla jaa sakta hai.
 * Backend na pahunche to list khaali aati hai aur popup bina daam ke
 * chalta hai — chunna phir bhi kaam karta hai.
 */
export type GiftPrice = {
  slug: string;
  price: number;
  size: string | null;
  /** The struck-through price. Comes from the server; null means no discount. */
  compareAt: number | null;
};

/**
 * Chuni hui honey → us combo ki ASLI photo.
 *
 * Naam wahi `comboKey` hai jo cart aur backend dono banate hain:
 * slug sort karke "-" se jode. Isliye user kis kram mein chune, farak
 * nahi padta — "tulsi phir acacia" aur "acacia phir tulsi" dono ek hi
 * file pe pahunchte hain.
 *
 * 15 combination hain aur 15 photos (`scripts/import-gift-combos.mjs`),
 * to har chunav ki apni photo hai — koi generic "gift box" nahi.
 */
export function comboImage(slugs: string[]): string {
  const key = [...slugs].map((s) => s.trim().toLowerCase()).sort().join("-");
  return `/images/gifting/combos/${key}.webp`;
}

/* Card ki photo — har naap ka ek namoona combo. Card kisi ek combo ka
   nahi hota (user popup mein chunta hai), isliye yahan sirf "aisa
   dikhega" wali ek photo chahiye. */
const SAMPLE = {
  1: comboImage(["tulsi"]),
  2: comboImage(["acacia", "tulsi"]),
  3: comboImage(["acacia", "multifloral", "tulsi"]),
  4: comboImage(["acacia", "barseem", "multifloral", "tulsi"]),
} as const;

export const giftPacks: GiftPack[] = [
  {
    key: "gift-1",
    size: 1,
    name: "Single Gift Box",
    description: ["One jar, wrapped", "and ready to give."],
    image: SAMPLE[1],
  },
  {
    key: "gift-2",
    size: 2,
    name: "Duo Gift Box",
    description: ["Two jars, paired", "however you like."],
    image: SAMPLE[2],
  },
  {
    key: "gift-3",
    size: 3,
    name: "Trio Gift Box",
    description: ["Three jars, your", "pick of the four."],
    image: SAMPLE[3],
  },
  {
    key: "gift-4",
    size: 4,
    name: "Complete Collection",
    description: ["All four honeys,", "in one box."],
    image: SAMPLE[4],
  },
];

/**
 * Popup mein chunne ke liye chaaron honey — wahi list jo "Our Honeys"
 * section chalati hai, dobara nahi likhi. Naam ya slug kabhi badla to
 * dono jagah ek saath badlega.
 */
export const giftChoices: Honey[] = honeys;

/**
 * Ek gift box mein zyada se zyada kitne — user ne 10 kaha, per cart line.
 * Matlab 10 "Tulsi single box" AND 10 "Tulsi+Acacia duo" dono ho sakte
 * hain; har line apni alag ginti rakhti hai.
 *
 * Ye sirf UI ki rok hai. Asli faisla server ka hai
 * (`cart.max_qty_per_bundle`), kyunki browser ki roki hui cheez
 * bharosemand nahi hoti.
 */
export const MAX_GIFT_QTY = 10;

/**
 * Which box sizes (1, 2, 3 or 4 jars) can be bought right now.
 *
 * It comes from the server's own list of boxes, which holds only ACTIVE
 * boxes, each with whether its jars are in stock. A size is available when
 * at least one box of that size is. So a box is "sold out" by switching it
 * off in the database (`Bundles.IsActive`), or by its jars running out, and
 * the shop, the cart and checkout all agree, with no list kept in the code.
 *
 * `null` means the boxes could not be read at all: show everything as before
 * rather than claim a sell-out the server never reported.
 */
export function availableGiftSizes(bundles: ApiBundle[] | null): number[] | null {
  if (bundles === null) return null;
  const sizes = new Set<number>();
  for (const b of bundles) if (b.inStock && b.maxPurchaseQty > 0) sizes.add(b.slugs.length);
  return [...sizes];
}
