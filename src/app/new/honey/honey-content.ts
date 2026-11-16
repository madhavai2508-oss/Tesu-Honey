/**
 * ─────────────────────────────────────────────────────────────
 *  THE FOUR HONEY PAGES — /honey/tulsi, /honey/acacia, ...
 * ─────────────────────────────────────────────────────────────
 *  What each page says, beyond what `honeys.ts` already holds (name, jars,
 *  photos). Keyed by the honey's slug.
 *
 *  Only what the site already says elsewhere: the taste words are the ones on
 *  the product cards, "each honey comes from its own bloom" and "tastes of the
 *  place and the season" are the owner's lines, and the processing sentence is
 *  the Our Story page's. No health claims, no "organic" or "lab tested", and
 *  nothing about how a honey crystallises beyond the owner's own sentence:
 *  those would need the owner's evidence (and FSSAI/ASCI rules apply to food
 *  claims).
 *
 *  `alsoSearchedAs` lists the other spellings people type. The jar labels say
 *  "Berseem" and "Multiflora", the site says "Barseem" and "Multifloral";
 *  searchers use all four, so the page names them in plain sentences.
 * ─────────────────────────────────────────────────────────────
 */

export type HoneyPage = {
  /** The one-line taste, as on the cards */
  taste: string;
  /** What the honey is made from */
  bloom: string;
  intro: string[];
  ways: string[];
  /** Other names people search for, written into the page as a sentence */
  alsoSearchedAs: string;
};

const MADE =
  "We keep our own bees, so we know where every jar comes from. The honey is gently filtered to remove wax and impurities, and nothing is added: no sugar, no syrup, no flavour.";

export const honeyPages: Record<string, HoneyPage> = {
  tulsi: {
    taste: "Aromatic, herbal and soothing",
    bloom: "Tulsi (holy basil) blossom",
    intro: [
      "Tulsi honey comes from the blossom of tulsi, the holy basil that grows across rural India. It is aromatic, herbal and soothing, with a character you notice from the first spoonful.",
      MADE,
    ],
    ways: [
      "Stir a spoon into warm water or herbal tea",
      "Drizzle over curd, porridge or fruit",
      "Spread on toast, paratha or roti",
      "Use it in place of sugar in warm drinks",
    ],
    alsoSearchedAs: "You may also know it as holy basil honey or tulsi shahad.",
  },
  acacia: {
    taste: "Light, delicate and naturally sweet",
    bloom: "Acacia blossom",
    intro: [
      "Acacia honey is light, delicate and naturally sweet, an easy everyday honey that does not overpower what it is added to.",
      MADE,
    ],
    ways: [
      "Sweeten tea, lemon water or coffee",
      "Drizzle over yoghurt, fruit or porridge",
      "Pour over pancakes, waffles and desserts",
      "Whisk into salad dressings and marinades",
    ],
    alsoSearchedAs: "You may also know it as acacia shahad.",
  },
  multifloral: {
    taste: "Bold, rich and full-bodied",
    bloom: "Nectar of many wild flowers",
    intro: [
      "Multifloral honey is bold, rich and full-bodied. It is made from the nectar of many different flowers, so each harvest tastes of the place and the season it was made in.",
      MADE,
    ],
    ways: [
      "Take a spoonful straight from the jar",
      "Stir into warm milk or masala chai",
      "Spread on bread, roti or dosa",
      "Use it to glaze roasted vegetables",
    ],
    alsoSearchedAs:
      "It is also called multiflora honey, wildflower honey or mixed flower honey.",
  },
  barseem: {
    taste: "Smooth, malty and nourishing",
    bloom: "Barseem (Egyptian clover) blossom",
    intro: [
      "Barseem honey is smooth, malty and nourishing. Barseem, also spelt berseem and known in English as Egyptian clover, is a winter crop grown widely across northern India, and its blossom gives this honey its gentle, rounded sweetness.",
      MADE,
    ],
    ways: [
      "Stir into warm milk or oats",
      "Drizzle over parathas, toast or fruit",
      "Sweeten tea or lemon water",
      "Use it in baking in place of sugar",
    ],
    alsoSearchedAs:
      "It is also searched as berseem honey, clover honey or Egyptian clover honey.",
  },
};
