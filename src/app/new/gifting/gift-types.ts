/**
 * ─────────────────────────────────────────────────────────────
 *  GIFT BOXES — THE FORM'S FIRST QUESTION
 * ─────────────────────────────────────────────────────────────
 *  Every combination of Dihat's four honeys: four single-jar boxes,
 *  six duos, four trios and the complete collection — fifteen, exactly
 *  the bundles the shop sells.
 *
 *  A buyer picks one box per request. Planning a second box is a second
 *  request (and a second consultation); requests from the same phone
 *  number are grouped for the sales team.
 *
 *  The id is the shop's bundle key — slugs sorted and hyphen-joined, as
 *  the backend's Bundle.BuildKey makes it — and the list is generated,
 *  not typed out, in the same way on the backend
 *  (GiftingLeadOptions.GiftTypes), so the two cannot drift.
 * ─────────────────────────────────────────────────────────────
 */

export type Honey = {
  slug: string;
  name: string;
  /** The dot beside the name: the colour of that honey's carton, for recognition, never a label. */
  tone: string;
};

/** In the order the page shows them. */
export const HONEYS: readonly Honey[] = [
  { slug: "tulsi", name: "Tulsi", tone: "#56733a" },
  { slug: "acacia", name: "Acacia", tone: "#d6b35e" },
  { slug: "multifloral", name: "Multifloral", tone: "#a3452d" },
  { slug: "barseem", name: "Barseem", tone: "#6e4b2f" },
];

const DIWALI = "/images/gifting/diwali/";

export type GiftSize = {
  size: 1 | 2 | 3 | 4;
  name: string;
  jars: string;
  /** The Diwali pack photographed at this size. */
  image: string;
};

export const GIFT_SIZES: readonly GiftSize[] = [
  { size: 1, name: "Single Gift", jars: "1 jar", image: `${DIWALI}t.webp` },
  { size: 2, name: "Duo Gift", jars: "2 jars", image: `${DIWALI}ta.webp` },
  { size: 3, name: "Trio Gift", jars: "3 jars", image: `${DIWALI}tam.webp` },
  { size: 4, name: "Complete Collection", jars: "4 jars", image: `${DIWALI}tmba.webp` },
];

export type GiftType = {
  id: string;
  size: GiftSize;
  honeys: readonly Honey[];
  /** "Tulsi + Acacia" */
  honeyNames: string;
  /** "Duo Gift · Tulsi + Acacia" — what sales and the emails see. */
  label: string;
};

function combinations<T>(items: readonly T[], k: number): T[][] {
  if (k === 0) return [[]];
  const out: T[][] = [];
  items.forEach((item, i) => {
    for (const rest of combinations(items.slice(i + 1), k - 1)) out.push([item, ...rest]);
  });
  return out;
}

export const GIFT_TYPES: readonly GiftType[] = GIFT_SIZES.flatMap((size) =>
  combinations(HONEYS, size.size).map((honeys) => {
    const honeyNames = honeys.map((h) => h.name).join(" + ");
    return {
      id: honeys
        .map((h) => h.slug)
        .sort()
        .join("-"),
      size,
      honeys,
      honeyNames,
      label: `${size.name} · ${honeyNames}`,
    };
  }),
);

const BY_ID = new Map(GIFT_TYPES.map((g) => [g.id, g]));

export const giftTypeById = (id: string) => BY_ID.get(id) ?? null;
export const isGiftType = (id: string) => BY_ID.has(id);
