/**
 * ─────────────────────────────────────────────────────────────
 *  THE HONEY GUIDE — /guide and /guide/<slug>
 * ─────────────────────────────────────────────────────────────
 *  Most searches about honey are questions ("how to identify pure honey",
 *  "why has my honey turned hard"), not product names. These articles answer
 *  them, link to the honey pages, and give Google real, useful text to rank.
 *
 *  Rules these were written under (keep them when editing):
 *    - Nothing about health or medicine. Honey is described as a food.
 *    - Nothing about Dihat that is not already on the site (own apiaries,
 *      nothing added, glass jars, FSSAI licence, the four varieties and their
 *      taste words, the gifting options as written on /gifting).
 *    - No claim that Dihat is "organic", "lab tested" or "raw", and no test
 *      result: nothing in the owner's files supports them.
 *    - Where an article makes a general statement about honey, it is the kind
 *      found in any beekeeping or food-safety guide, and it is kept general
 *      (no figures that could be wrong).
 *  The owner should read each article once before it goes live.
 *
 *  Inline links are written `[label](/path)` and become real links.
 * ─────────────────────────────────────────────────────────────
 */

export type Block = { h: string; p?: string[]; ul?: string[]; ol?: string[] };

export type Guide = {
  slug: string;
  /** The page's <h1> */
  title: string;
  /** The <title>, with the question people type */
  metaTitle: string;
  description: string;
  lead: string;
  blocks: Block[];
  cta: { text: string; label: string; href: string };
  related: string[];
  /** ISO date of the last real change to the words */
  updated: string;
  /** Minutes to read, rounded */
  minutes: number;
};

export const GUIDE_UPDATED = "2026-11-12";

export const guides: Guide[] = [
  {
    slug: "how-to-identify-pure-honey",
    title: "How to identify pure honey (and the home tests that don’t work)",
    metaTitle: "How to Identify Pure Honey: What Works and What Doesn’t",
    description:
      "The water, thumb and flame tests for honey are not reliable. Here is what actually tells you more: the label, the seller, the price and lab evidence.",
    lead: "Honey is one of the foods most often mixed with cheaper syrups. Many people try the water, thumb or flame test at home. They are easy, but they are not proof. This guide explains why, and what you can check instead.",
    blocks: [
      {
        h: "The home tests you will hear about",
        p: [
          "The usual advice is a water-glass test (pure honey sinks in a lump), a thumb test (a drop stays round and does not spread), a flame test (honey burns on a cotton wick) or an ant test. All of them measure how thick or dry a liquid is, not what is in it.",
        ],
        ul: [
          "Thick syrups can be made to pass them, because they are designed to look and behave like honey.",
          "Genuine honey with a little extra moisture can fail them, and honey that has been warmed can behave differently from the same honey cold.",
          "So a pass does not prove purity, and a fail does not prove a fake.",
        ],
      },
      {
        h: "What tells you more",
        ol: [
          "The label. The ingredient list should say honey and nothing else. A food business in India must print its FSSAI licence number, and the jar should show a batch or best-before date and the seller’s address.",
          "Where it comes from. A seller who keeps its own bees, or can tell you the flower source and the season of the harvest, is easier to trust than a brand that cannot say.",
          "The price. Honey is slow and costly to produce. A price far below what honest honey costs is a warning, not a bargain.",
          "Variation. Real honey changes a little from one harvest to the next, in colour, aroma and how quickly it sets. Honey that is identical every single time should make you ask questions.",
          "Laboratory evidence. This is the only reliable test. Detecting modern syrups needs specialised lab methods (such as NMR profiling), which is why home tests cannot do it. A seller who can show a recent lab report for the batch is giving you real evidence.",
        ],
      },
      {
        h: "Crystallised honey is not fake honey",
        p: [
          "Many people think honey that turns thick or grainy has been adulterated. It is the opposite: crystallising is a natural process in real honey. [Why honey crystallises, and how to make it runny again](/guide/why-honey-crystallises) explains it.",
        ],
      },
      {
        h: "How we approach it at Dihat",
        p: [
          "Dihat honey comes from apiaries we keep ourselves, and nothing is added: no sugar, no syrup, no colour, no flavour. Every jar is filled into glass and sealed, and our FSSAI licence number is 22226093000530. You can read [how we make it](/our-story) and meet [the family behind the farm](/about-us).",
        ],
      },
    ],
    cta: { text: "Four single-origin honeys, each from its own bloom.", label: "See our honeys", href: "/#our-honeys" },
    related: ["tulsi-acacia-multifloral-barseem-honey", "why-honey-crystallises"],
    updated: GUIDE_UPDATED,
    minutes: 4,
  },
  {
    slug: "tulsi-acacia-multifloral-barseem-honey",
    title: "Tulsi, acacia, multifloral or barseem honey: how they differ and which to choose",
    metaTitle: "Tulsi vs Acacia vs Multifloral vs Barseem Honey: Which to Buy",
    description:
      "A simple guide to the taste of tulsi, acacia, multifloral and barseem honey, and which one suits tea, milk, toast or gifting.",
    lead: "Honey takes its taste from the flowers the bees visit. Dihat sells four single-origin honeys, each from its own bloom. This guide helps you choose by taste and by how you plan to use it.",
    blocks: [
      {
        h: "Why one honey tastes different from another",
        p: [
          "Bees make honey from nectar, and every flower gives a different nectar. That is why a honey made from one blossom is light and delicate, while another is bold and rich. It also means each harvest tastes of the place and the season it was made in.",
        ],
      },
      {
        h: "The four honeys",
        ul: [
          "[Tulsi honey](/honey/tulsi): aromatic, with a gentle herbal finish. Made from the blossom of tulsi (holy basil).",
          "[Acacia honey](/honey/acacia): light, delicate and mild. An easy everyday honey that does not overpower what it is added to.",
          "[Multifloral honey](/honey/multifloral): bold, rich and full-bodied. Made from the nectar of many wild flowers, also called wildflower honey.",
          "[Barseem honey](/honey/barseem): smooth, rich and malty. Barseem, also spelt berseem, is Egyptian clover, a winter crop grown across northern India.",
        ],
      },
      {
        h: "Which one for what",
        ul: [
          "Tea, lemon water or coffee: acacia is the mildest and lets the drink come through.",
          "Warm milk, masala chai or oats: barseem or multifloral have enough body to stand up to them.",
          "Curd, porridge, fruit: acacia for a light touch, tulsi if you like a herbal note.",
          "Toast, paratha or roti: any of the four. Multifloral and barseem are the heartiest.",
          "Marinades, glazes and dressings: multifloral, for the stronger flavour.",
          "If you cannot decide: take a small jar of two and compare. All four come in 125 g, 225 g and 400 g glass jars.",
        ],
      },
      {
        h: "Which jar size?",
        p: [
          "The bigger the jar, the less you pay per 100 g. A 125 g jar is the way to try a new variety. If you already know you like one, the 400 g jar is the better value.",
        ],
      },
      {
        h: "Buying more than one",
        p: [
          "A box of two, three or all four honeys makes an easy gift. See our [gift packs](/shop#gift-packs), or read about [honey as a corporate gift](/guide/honey-as-a-corporate-gift).",
        ],
      },
    ],
    cta: { text: "Pick a honey and see the jar sizes and prices.", label: "Shop our honeys", href: "/shop" },
    related: ["how-to-identify-pure-honey", "everyday-ways-to-use-honey"],
    updated: GUIDE_UPDATED,
    minutes: 3,
  },
  {
    slug: "why-honey-crystallises",
    title: "Why honey crystallises, and how to make it runny again",
    metaTitle: "Why Honey Crystallises (and How to Make It Runny Again)",
    description:
      "Crystallised honey is not spoiled or fake. It is a natural process. Here is why it happens and how to make it runny again safely.",
    lead: "If your honey has turned thick, grainy or solid, nothing is wrong with it. This is crystallisation, and it is a natural process in real honey. Here is why it happens and how to loosen it.",
    blocks: [
      {
        h: "What crystallisation is",
        p: [
          "Honey is mostly two sugars, glucose and fructose, dissolved in a little water. Glucose does not stay dissolved forever. Over time it forms tiny crystals, and the honey slowly turns from clear and runny to thick, creamy or grainy.",
        ],
      },
      {
        h: "Why some honey sets faster",
        ul: [
          "The flower. Honeys differ in how much glucose they hold, so some set within weeks and others stay liquid for a long time.",
          "Temperature. Cool weather speeds it up. This is why honey often sets in winter and in a refrigerator.",
          "Tiny particles. Fine specks of pollen and wax give crystals something to grow on. Honey that is not heavily filtered tends to set sooner.",
        ],
      },
      {
        h: "Is it safe, and is it still good honey?",
        p: [
          "Yes. Crystallised honey is exactly the same honey, only with a different texture and a paler colour. It is safe to eat and has not spoiled. Some people prefer it, because it spreads like butter and does not drip.",
        ],
      },
      {
        h: "How to make it runny again",
        ol: [
          "Keep the lid on and stand the jar in a bowl of warm water. Warm, not boiling: water you could comfortably keep your hand in.",
          "Leave it for 10 to 15 minutes, then stir.",
          "Repeat if it is still grainy. Change the water if it has cooled.",
        ],
        p: [
          "Do not boil honey or heat it fiercely: strong heat dulls the aroma and flavour that make it worth buying. Do not pour boiling water onto a cold glass jar, because the glass can crack. Dihat honey comes in glass jars, so let the water be warm.",
        ],
      },
      {
        h: "How to store honey",
        p: [
          "Keep the lid tightly closed in a cool, dry place away from direct sunlight. You do not need to put it in the refrigerator, and the cold makes it set faster. Always use a clean, dry spoon.",
        ],
      },
      {
        h: "Is crystallised honey a sign of fake honey?",
        p: [
          "No. It is not a sign of fake honey, and honey that never sets is not proof of purity either. See [how to identify pure honey](/guide/how-to-identify-pure-honey) for what really tells you more.",
        ],
      },
    ],
    cta: { text: "Honey from our own apiaries, packed in glass.", label: "Read our story", href: "/our-story" },
    related: ["how-to-identify-pure-honey", "everyday-ways-to-use-honey"],
    updated: GUIDE_UPDATED,
    minutes: 3,
  },
  {
    slug: "honey-as-a-corporate-gift",
    title: "Honey as a corporate gift: how to choose a gift box",
    metaTitle: "Honey as a Corporate Gift: How to Choose a Gift Box",
    description:
      "How to choose a corporate honey gift for clients, partners and teams: quantity, jars per box, branding, delivery and when to order.",
    lead: "Honey is a gift almost everyone can accept: it is food, it keeps well, and it suits festivals from Diwali to the new year. Here is how to choose the right box for your clients, partners or team.",
    blocks: [
      {
        h: "Why honey works as a gift",
        ul: [
          "It is something people actually use, not another object for a shelf.",
          "It travels and keeps well in a sealed glass jar.",
          "A honey with a story, one made from its own flower on a farm you can name, says more than a generic hamper.",
        ],
      },
      {
        h: "Decide these first",
        ol: [
          "How many people. This sets the budget and the lead time. Large orders need more production time.",
          "How many jars per box. Our boxes hold one, two, three or all four honeys. A single jar suits a large list; the full four-honey collection suits a key client.",
          "Who you are giving to. Honey is not suitable for infants under 12 months, and some recipients avoid honey. Check your list if you can.",
          "Branding. Corporate branding can be added through selected elements such as a card, tag, sleeve or outer presentation. What is available depends on quantity, format and production time.",
          "Delivery. Multi-address delivery may be available depending on quantity, locations and timeline.",
        ],
      },
      {
        h: "When to order",
        p: [
          "Order early. Festive seasons are busy for everyone, and personalised boxes take longer than ready ones. Tell us your date and we can say whether it is possible.",
        ],
      },
      {
        h: "Planning a corporate order with Dihat",
        p: [
          "Our [corporate gifting page](/gifting/corporate) lets you describe what you need (quantity, honeys, branding and date) and our team follows up. For one-off gifts, our ready [gift packs](/shop#gift-packs) are on the home page.",
        ],
      },
    ],
    cta: { text: "Tell us what you need and we will get back to you.", label: "Plan your corporate gift", href: "/gifting/corporate" },
    related: ["tulsi-acacia-multifloral-barseem-honey", "how-to-identify-pure-honey"],
    updated: GUIDE_UPDATED,
    minutes: 3,
  },
  {
    slug: "everyday-ways-to-use-honey",
    title: "Everyday ways to use honey in drinks, breakfast and cooking",
    metaTitle: "How to Use Honey: Easy Everyday Ideas for Drinks and Cooking",
    description:
      "Simple ways to use honey every day: in tea and lemon water, on breakfast, in marinades and dressings, and in place of sugar when baking.",
    lead: "A jar of honey is more than a spread. These are simple ways to use it every day, and which of our four honeys suits each one.",
    blocks: [
      {
        h: "Drinks",
        ul: [
          "Stir a spoon into warm (not boiling) water with lemon, or into tea or coffee. Acacia is the mildest.",
          "Warm milk or masala chai: barseem and multifloral are rich enough to come through.",
          "Add it to a drink once it has cooled a little, so you keep its aroma.",
        ],
      },
      {
        h: "Breakfast",
        ul: [
          "Drizzle over curd, porridge or oats, with fruit.",
          "Spread on toast, paratha or roti.",
          "Pour over pancakes, waffles or dosa.",
        ],
      },
      {
        h: "Savoury cooking",
        ul: [
          "Whisk into salad dressings with lemon, oil and salt.",
          "Mix into a marinade for vegetables, paneer or chicken.",
          "Brush on roasted vegetables near the end of cooking for a glaze. Honey browns quickly, so watch it.",
        ],
      },
      {
        h: "Baking",
        p: [
          "Honey is sweeter than sugar and holds more moisture. When you replace sugar with it, use a little less honey than the sugar the recipe asks for, reduce the other liquid slightly, and bake at a slightly lower temperature because honey browns faster.",
        ],
      },
      {
        h: "A few reminders",
        ul: [
          "Do not give honey to infants under 12 months.",
          "If it turns thick or grainy, that is [natural crystallisation](/guide/why-honey-crystallises). Stand the jar in warm water to loosen it.",
          "Use a clean, dry spoon, and keep the lid tightly closed.",
        ],
      },
    ],
    cta: { text: "Four honeys, each with its own taste.", label: "Choose your honey", href: "/#our-honeys" },
    related: ["tulsi-acacia-multifloral-barseem-honey", "why-honey-crystallises"],
    updated: GUIDE_UPDATED,
    minutes: 3,
  },
];

export const guideBySlug = (slug: string) => guides.find((g) => g.slug === slug);
