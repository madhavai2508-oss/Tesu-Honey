/**
 * ─────────────────────────────────────────────────────────────
 *  CORPORATE GIFTING — THE STORY, ONE FILE
 * ─────────────────────────────────────────────────────────────
 *  A story-driven landing page: pictures carry the argument, copy is
 *  cut to headlines, captions and the CTA.
 *
 *  TWO SOURCES, TWO JOBS
 *    Blueprint  (`Revamp docs/DIHAT_Corporate_Gifting_Landing_Page_
 *               Blueprint_Claude_Ready.docx`) — the ORDER of the story and
 *               the rules: the seven belief beats that may never be dropped
 *               (outcome, problem, reframe, brand meaning, category
 *               thought, authority, action), mobile locks, claims gate,
 *               asset rules.
 *    Lean copy  (`Revamp docs/new content.md`) — the WORDS. Every line
 *               here is taken or shortened from it.
 *
 *  THE STORY, IN CHAPTERS
 *    Hero      The outcome — send something that stays
 *    01        The problem — gifts are received, opened, consumed, forgotten
 *              and the reframe — most gifts create a moment; Dihat a ritual
 *    02        Brand meaning — rooted in rural India (dihat.in's honey tree)
 *    03        The gift — thoughtful, useful, memorable
 *    04        Formats — begin with one, build up to the collection
 *    05        Personalization — built around your relationships
 *    06        Authority — from apiary to gifting, and the founder
 *    07        Action — one conversation, three steps
 *    FAQ, then the final ask.
 *
 *  HEADLINES follow dihat.in: a plain lead and an italic olive accent
 *  ("Dihat *brings it home.*"). `break` puts the accent on its own line.
 *
 *  IMAGES come from the owner's folders — `assets/giftings` for gift
 *  packs, `IMAGES` for the rest — via the web copies in `public/images`.
 *  `src: null` is a photograph that does not exist yet: development shows
 *  a labelled placeholder, production shows nothing (never a stand-in
 *  for founder, apiary or processing evidence).
 *
 *  GIFT PACKS are the 400 g jar sets in `public/images/gifting/diwali/`.
 *  They sit on white, so every surface that shows one is white.
 *
 *  REVIEW FLAGS (`review`) show in development only.
 *
 *  NAMES follow the cartons (Multifloral, Barseem) — the owner's decision,
 *  though the lean copy writes "Multiflora" and "Berseem".
 *
 *  WHAT IS DELIBERATELY ABSENT: retail price, discount, quantity
 *  steppers, Add to Cart, health/medical claims.
 * ─────────────────────────────────────────────────────────────
 */

export type Headline = {
  lead: string;
  accent: string;
  /** Accent on its own line. */
  break?: boolean;
};

export type Photo = {
  /** `null` = not photographed yet. */
  src: string | null;
  alt: string;
  /** Asset ID in the wireframe's shot list. */
  id: string;
  /** Shown in the development placeholder when `src` is null. */
  need?: string;
  /** Development-only warning pinned to the image. */
  review?: string;
  /** `cover` crops a photograph to its frame; the default `contain` shows all of a product render. */
  fit?: "cover" | "contain";
};

/** The gift-pack images: 400 g jar sets. */
const DIWALI = "/images/gifting/diwali/";

/* ═══════════════ OPTIONAL EVENT ANNOUNCEMENT BAR ═══════════════ */

/** Shown only on event QR or campaign traffic; dismissible, never a countdown. */
export const eventRibbon = {
  copy: "Dihat Corporate Diwali Gifting Pre-Bookings Are Now Open",
  dismissLabel: "Dismiss announcement",
} as const;

/* ═══════════════ HERO — THE OUTCOME ═══════════════ */

export const hero = {
  eyebrow: "DIHAT CORPORATE WELLNESS GIFTING",
  /** Copy lock in the blueprint — both sentences, as written. */
  headline: {
    lead: "This Diwali, don’t just send another gift.",
    accent: "Send something that stays.",
    break: true,
  } satisfies Headline,
  cta: "Plan My Corporate Gift",
  ctaMicrocopy: "No immediate purchase.",
  trust: ["Own Apiaries", "Four Distinct Honeys", "Corporate Personalization", "Gifting Support"],
  /**
   * The four 400 g jars as a transparent cutout ("Four DIHAT Honey Jars
   * Product Cutout.png", cropped to the jars and saved as WebP). It replaces
   * the Diwali Complete Collection photo, whose white ground showed as a
   * white panel on the cream page. The cutout sits straight on the page;
   * `HeroStage` gives it a glow and a floor shadow.
   */
  image: {
    src: "/images/gifting/diwali/four-jars-cutout.webp",
    id: "A1",
    alt: "Dihat Tulsi, Multiflora, Berseem and Acacia Honey, four 400 g jars side by side",
  } satisfies Photo,
} as const;

/* ═══════════════ CHAPTER 01 — THE PROBLEM, AND THE REFRAME ═══════════════ */

export const problem = {
  chapter: "01",
  eyebrow: "CHANGE THE GIFTING EQUATION",
  headline: { lead: "A corporate gift should", accent: "do more than arrive." } satisfies Headline,
  /**
   * The blueprint's four-state memory line, shown as words only (owner's
   * call). The enemy is forgettable gifting — never mithai, dry fruits or
   * any other category.
   */
  memoryLine: ["Received", "Opened", "Consumed", "Forgotten"],
  comparison: [
    { from: "Chosen as an item", to: "Designed as an experience" },
    { from: "Remembered briefly", to: "Used beyond the occasion" },
    { from: "One option for everyone", to: "The right format for each relationship" },
  ],
  /** Belief beat 5 — the category thought the whole page turns on. */
  signature: { lead: "Most gifts create a moment.", accent: "Dihat creates a ritual.", break: true } satisfies Headline,
} as const;

/* ═══════════════ CHAPTER 02 — WHY DIHAT ═══════════════ */

export const brandMeaning = {
  chapter: "02",
  eyebrow: "ROOTED IN RURAL INDIA",
  headline: {
    lead: "Dihat is not a place we left behind.",
    accent: "It is the goodness we want to carry forward.",
    break: true,
  } satisfies Headline,
  /** Told by dihat.in's own honey tree — the source: tree, hive, flowers, bees. */
  statement: { lead: "Dehati does not mean inferior.", accent: "It means connected to the source.", break: true } satisfies Headline,
} as const;

/* ═══════════════ CHAPTER 03 — THE GIFTING EXPERIENCE ═══════════════ */

export const experience = {
  chapter: "03",
  eyebrow: "INTRODUCING DIHAT CORPORATE GIFTING",
  headline: {
    lead: "A premium gift with rural roots,",
    accent: "everyday usefulness and a story worth sharing.",
  } satisfies Headline,
  /** The doc's experience statement, one line per picture. */
  items: [
    {
      n: "01",
      caption: "Thoughtful when it arrives.",
      kind: "pack",
      image: {
        src: `${DIWALI}tb.webp`,
        id: "A2",
        alt: "A Dihat Duo gift of Tulsi and Barseem honey, two 400 g jars",
      },
    },
    {
      n: "02",
      caption: "Useful after it opens.",
      kind: "ritual",
      image: {
        src: "/images/products/transparent/tulsi-bottle.webp",
        id: "A4",
        alt: "A jar of Dihat Tulsi Honey beside a fresh tulsi sprig",
      },
    },
    {
      n: "03",
      caption: "Memorable because it means something.",
      kind: "botanicals",
      image: { src: "botanicals", id: "A3", alt: "" },
    },
  ],
} as const;

/** The four real botanical flat-lays (`IMAGES/Square/1–4`), in honey order. */
export const botanicals = [
  { src: "/images/gallery-1.webp", alt: "A flowering tulsi sprig" },
  { src: "/images/gallery-2.webp", alt: "Acacia blossom and leaves" },
  { src: "/images/gallery-4.webp", alt: "A flowering wild sprig" },
  { src: "/images/gallery-3.webp", alt: "Barseem clover in flower" },
] as const;

/* ═══════════════ CHAPTER 04 — GIFT FORMATS ═══════════════ */

export const formatSection = {
  chapter: "04",
  eyebrow: "A FORMAT FOR EVERY IMPORTANT RELATIONSHIP",
  headline: { lead: "Begin with one.", accent: "Build up to the complete Dihat collection." } satisfies Headline,
  /** Opens the same requirement form, tagged `format_help`. */
  cta: "Help Me Choose the Right Format",
} as const;

/**
 * A build-up: each format adds one honey — `T.png`, `TA.png`, `TAM.png`,
 * `TMBA.png` from the Diwali set. dihat.in sells Duo and Trio as the
 * buyer's pick, so these are example sets.
 *
 * The Diwali renders are not transparent — they sit on white — so every pack
 * picture gets a white tile (`.dg-pack__art`).
 *
 * "Gift", not "Box": the packs are organza-wrapped, and the blueprint
 * forbids calling a pack a box when no structural box is included.
 */
export const formats = [
  {
    key: "single",
    name: "Single Gift",
    bestFor: "Event delegates and teams",
    image: {
      src: `${DIWALI}t.webp`,
      id: "A5",
      alt: "Single Gift: a 400 g jar of Dihat Tulsi Honey",
    },
  },
  {
    key: "duo",
    name: "Duo Gift",
    bestFor: "Employees and partners",
    image: {
      src: `${DIWALI}ta.webp`,
      id: "A6",
      alt: "Duo Gift: Dihat Tulsi and Acacia Honey, two 400 g jars",
    },
  },
  {
    key: "trio",
    name: "Trio Gift",
    bestFor: "Premium clients and leadership",
    image: {
      src: `${DIWALI}tam.webp`,
      id: "A7",
      alt: "Trio Gift: Dihat Tulsi, Acacia and Multifloral Honey, three 400 g jars",
    },
  },
  {
    key: "complete",
    name: "Complete Collection",
    bestFor: "Key clients and senior leadership",
    image: {
      src: `${DIWALI}tmba.webp`,
      id: "A8",
      alt: "Complete Collection: Dihat Tulsi, Multifloral, Barseem and Acacia Honey, four 400 g jars",
    },
  },
] as const;

/** The honey selection strip — the first word of each lean-copy descriptor. */
export const honeyVariants = [
  { slug: "tulsi", name: "Tulsi Honey", note: "Aromatic" },
  { slug: "acacia", name: "Acacia Honey", note: "Delicate" },
  { slug: "multifloral", name: "Multifloral Honey", note: "Bold" },
  { slug: "barseem", name: "Barseem Honey", note: "Malty" },
] as const;

/* ═══════════════ CHAPTER 05 — PERSONALIZATION ═══════════════ */

export const personalization = {
  chapter: "05",
  eyebrow: "BUILT AROUND YOUR RELATIONSHIPS",
  headline: {
    lead: "Your relationships are not standard.",
    accent: "Your gifts should not be either.",
    break: true,
  } satisfies Headline,
  /**
   * A10, the "Your Logo" mock-up, is not made yet. The Duo pack is shown.
   */
  image: {
    src: `${DIWALI}ta.webp`,
    id: "A10",
    alt: "A Dihat Duo gift of Tulsi and Acacia honey, two 400 g jars",
  } satisfies Photo,
  /** The lean copy's corporate identity and message options. */
  options: [
    { n: 1, label: "Logo card" },
    { n: 2, label: "Gift tag" },
    { n: 3, label: "Sleeve" },
    { n: 4, label: "Outer presentation" },
    { n: 5, label: "Festive message or founder note" },
  ],
  recipients: ["Key Clients", "Channel Partners", "Leadership Teams", "Employees", "Event Delegates"],
  /** Load-bearing: every option is capability, not commitment. Stays next to them. */
  scope: "Options depend on quantity, format, destination and production time. Final feasibility is confirmed in the proposal.",
} as const;

/* ═══════════════ CHAPTER 06 — TRUST AND AUTHORITY ═══════════════ */

export const trustAuthority = {
  chapter: "06",
  eyebrow: "FROM OUR ROOTS TO YOUR RELATIONSHIPS",
  headline: {
    lead: "Agriculture in our roots.",
    accent: "Technology and systems in our experience.",
    break: true,
  } satisfies Headline,
  /**
   * The lean copy's process line, told in photographs — A11 to A14 from
   * `Revamp docs`, and the Diwali Single Gift as the last step.
   *
   * All photographs, their branding and the "Pure • Natural" carton print
   * were confirmed by the owner on 15 Sep 2026.
   */
  chain: [
    {
      label: "Apiary",
      photo: { src: "/images/gifting/proof/a11.webp", id: "A11", alt: "Rows of bee boxes across an apiary", fit: "cover" },
    },
    {
      label: "Harvest",
      photo: {
        src: "/images/gifting/proof/a12.webp",
        id: "A12",
        alt: "A beekeeper lifting a honeycomb frame from a bee box",
        fit: "cover",
      },
    },
    {
      label: "Processing",
      photo: { src: "/images/gifting/proof/a13.webp", id: "A13", alt: "Honey flowing from a processing machine into a bucket", fit: "cover" },
    },
    {
      label: "Packing",
      photo: {
        src: "/images/gifting/proof/a14.webp",
        id: "A14",
        alt: "A worker packing honey jars into shipping cartons",
        fit: "cover",
      },
    },
    {
      label: "Gifting",
      photo: {
        src: `${DIWALI}t.webp`,
        id: "A5",
        alt: "A Dihat Single Gift: one 400 g jar of Tulsi honey",
      },
    },
  ],
  founder: {
    /** `Revamp docs/A15.png` — the owner's founder photograph, at the apiary. */
    photo: {
      src: "/images/gifting/proof/a15.webp",
      id: "A15",
      alt: "Parmeshwar Patidar inspecting a bee box at the apiary",
      fit: "cover",
    } satisfies Photo,
    quote: "Can the roots I came from become the trust we take to the world?",
    name: "Parmeshwar Patidar",
  },
} as const;

/* ═══════════════ CHAPTER 07 — CONSULTATION ═══════════════ */

export const processSteps = {
  chapter: "07",
  eyebrow: "FROM REQUIREMENT TO READY-TO-GIFT",
  headline: {
    lead: "One conversation.",
    accent: "A gifting plan built around your requirement.",
    break: true,
  } satisfies Headline,
  steps: ["Share Your Requirement", "Receive Your Recommendation", "Approve the Proposal"],
  cta: "Plan My Corporate Gift",
  assurance: ["Private gifting consultation", "No immediate purchase", "Clear feasibility before commitment"],
  /** A16 — the live form's first step, captured from this build. */
  screenshot: {
    src: "/images/gifting/requirement-form-step1.png",
    alt: "Step 1 of the Dihat requirement form on a phone: quantity, budget and delivery date",
  },
} as const;

/* ═══════════════ ESSENTIAL FAQs ═══════════════ */

/**
 * Collapsed until tapped. Every answer is conditional by design: MOQs,
 * lead times, sample policy and delivery scope are still open commercial
 * inputs, and a stated number would be a claim no one has approved.
 */
export const faqs = [
  {
    q: "What is the minimum corporate gifting quantity?",
    a: "Minimum quantity depends on the selected format and level of customization. Share your approximate requirement and our team will recommend the suitable route.",
  },
  {
    q: "Can our company logo be added?",
    a: "Corporate branding may be added through selected elements such as a card, tag, sleeve or outer presentation. Availability depends on quantity, format and production time.",
  },
  {
    q: "Can Dihat work within a budget per gift?",
    a: "Yes. Share your target budget and quantity, and we will recommend the closest suitable available format and customization direction.",
  },
  {
    q: "Can gifts be delivered to multiple addresses?",
    a: "Multi-address fulfilment may be available depending on quantity, locations and timeline. The final scope and applicable charges are confirmed in the proposal.",
  },
  {
    q: "Can we see a sample before placing the order?",
    a: "Sample availability, charges and delivery depend on the selected format and location. Our team will explain the suitable option during the consultation.",
  },
] as const;

/* ═══════════════ FINAL CONVERSION — THE ACTION ═══════════════ */

export const finalCta = {
  eyebrow: "MAKE THIS GIFT MEAN MORE",
  headline: {
    lead: "The gift will be opened once.",
    accent: "Let the relationship be remembered much longer.",
    break: true,
  } satisfies Headline,
  cta: "Plan My Corporate Gift",
  microcopy: "No immediate purchase.",
  /** The only route back to retail on this page, deliberately secondary. */
  secondary: { label: "Explore Standard Dihat Gift Packs", href: "/shop#gift-packs" },
  /**
   * A17 — the same four-jar cutout as the hero, now on the olive band (the
   * Diwali photo's white ground showed as a white panel there). Empty alt:
   * the gift is already described in the hero, so a screen reader is not
   * told about it a second time.
   */
  image: { src: "/images/gifting/diwali/four-jars-cutout.webp", id: "A17", alt: "" } satisfies Photo,
} as const;

/* ═══════════════ FOOTER ═══════════════ */

export const footer = {
  brand: "DIHAT",
  line: "Rooted in rural India.",
  rights: "Dihat. All rights reserved.",
} as const;

/* ═══════════════ HEADER NAVIGATION ═══════════════ */

/** The blueprint's corporate nav, in page order. Cart and My Orders are deliberately absent. */
export const giftingNav = [
  { label: "Why Dihat", href: "#why-dihat" },
  { label: "Gifting Experience", href: "#gifting-experience" },
  { label: "Gift Formats", href: "#gift-formats" },
  { label: "Customization", href: "#customization" },
  { label: "FAQ", href: "#faq" },
] as const;

export const headerCta = "Plan My Gift";
