/**
 * ─────────────────────────────────────────────────────────────
 *  TESU — SITE CONTENT
 * ─────────────────────────────────────────────────────────────
 *  Poori website ka saara text, image aur link SIRF is file mein hai.
 *  Kuch bhi badalna ho to yahin badlo — code ko haath lagane ki zarurat nahi.
 *
 *  Site pe dikhne wala saara text ANGREZI mein hai. Comments Hinglish
 *  mein hain — wo sirf aapke padhne ke liye hain, site pe kahin nahi jaate.
 *
 *  Jahan `TODO:` likha hai, wahan abhi placeholder hai.
 * ─────────────────────────────────────────────────────────────
 */

export const brand = {
  /** Header aur footer mein dikhne wala naam */
  name: "Tesu",
  /** Browser tab ka title */
  title: "Tesu",
  /** SEO description — 150-160 characters. (Logo aur label se liya hua draft.) */
  description:
    "Raw, unfiltered single-origin honey from the forests of India. 100% natural, no added sugar, sustainably sourced.",
  /** Live domain — deploy ke baad confirm karna (email domain se liya hua) */
  url: "https://tesuhoney.com",
} as const;

export const contact = {
  // TODO: street address abhi nahi mila — sirf city line hai
  addressLines: ["Indore, Madhya Pradesh 452010"],
  phone: "+91 0000000000", // TODO: asli number
  email: "hello@tesuhoney.com",
  /** WhatsApp number — country code ke saath, bina + aur space ke. Khaali chhodo to hide ho jaayega. */
  whatsapp: "",
} as const;

export const socials = [
  { label: "Instagram", href: "TODO: https://instagram.com/..." },
  { label: "Facebook", href: "TODO: https://facebook.com/..." },
] as const;

/* ═══════════════════════════════════════════════════════════
   SHIPPING / PAYMENT KE RULES — AB YAHAN NAHI HAIN

   Pehle yahan `commerce` naam ka block tha: shippingFlat, freeShippingAbove,
   maxQtyPerProduct, maxQtyPerGiftBox.

   Ab ye sab DATABASE mein hain aur admin portal se badalte hain, isliye
   rate badalne ke liye deploy nahi karna padta:

     shipping.flat_rate           →  ₹99 flat
     shipping.free_above          →  ₹1500 se upar free
     cart.max_qty_per_product     →  ek product ki max quantity
     cart.max_qty_per_bundle      →  ek gift box ki max quantity
     store.currency               →  INR

   Site inhe API se leti hai:
     • cart aur checkout ke totals  →  POST /api/cart/price
     • checkout form ke rules       →  GET  /api/reference/checkout-form
     • stepper ki limit             →  product.maxPurchaseQty

   Yahan dobara mat likhna — do jagah ho gaye to kabhi na kabhi alag ho
   jaayenge, aur tab site kuch aur dikhayegi jabki charge kuch aur hoga.
   ═══════════════════════════════════════════════════════════ */

/**
 * Kaunse hisse abhi live hain.
 * `recipes: true` karte hi Recipes page nav mein aur site pe wapas aa jaayega —
 * uska poora code waisa ka waisa maujood hai, bas abhi chhupa hua hai.
 */
export const features = {
  recipes: false,
} as const;

/** Header navigation. Hester ke paas sirf 3 the — 4 se zyada mat rakhna. */
const allNav = [
  { label: "Shop", href: "/shop" },
  { label: "Our Story", href: "/our-story" },
  { label: "Recipes", href: "/recipes", feature: "recipes" },
] as const;

export const nav = allNav.filter(
  (item) => !("feature" in item) || features[item.feature],
);

/* ═══════════════════════════════════════════════════════════
   HOMEPAGE
   hero → products → gifting → image break → gallery → footer
   ═══════════════════════════════════════════════════════════ */

export const home = {
  /**
   * 1. HERO
   *
   * Photo mein koi text ya button nahi hai — sab kuch neeche asli HTML text
   * ki tarah aata hai. Isi wajah se Google use padh sakta hai, screen readers
   * bol sakte hain, aur text badalne ke liye photo dobara banwani nahi padti.
   *
   * Do versions: desktop ke liye chaudi (16:9), mobile ke liye lambi (9:16).
   */
  hero: {
    wide: "/images/bottle-banner-wide.webp",
    tall: "/images/bottle-banner-tall.webp",
    alt: "A jar of Tesu Tulsi honey beside a rakhi",
    href: "/shop",
    eyebrow: "This Raksha Bandhan",
    heading: "A Bond as Sweet as Honey",
    line: "Celebrate the bond with the goodness of natural forest honey.",
    ctaLabel: "Shop Rakhi Gifts",
  },

  /** 2. PRODUCTS */
  featured: {
    heading: "Only Natural Processed Raw Honey",
    supportLine: "Harvested by a Padma Shri awardee.",
    /** Yahan sirf product ke `slug` likhne hain — details products.ts se aayengi */
    slugs: ["tulsi", "acacia", "multifloral", "barseem"],
  },

  /** 3. IMAGE BREAK — ek badi full-bleed photo, koi text nahi */
  imageBreak: {
    wide: "/images/break-wide.webp",
    tall: "/images/break-tall.webp",
    alt: "All four Tesu honeys — Acacia, Barseem, Multifloral and Tulsi",
  },

  /** 4. GALLERY — theek 4 photos, koi caption nahi */
  gallery: [
    { image: "/images/gallery-1.webp", alt: "TODO: what this photo shows" },
    { image: "/images/gallery-2.webp", alt: "TODO: what this photo shows" },
    { image: "/images/gallery-3.webp", alt: "TODO: what this photo shows" },
    { image: "/images/gallery-4.webp", alt: "TODO: what this photo shows" },
  ],
} as const;

/* ═══════════════════════════════════════════════════════════
   GIFTING
   Homepage aur Shop, dono pe products ke neeche aata hai.
   User flavours chunta hai aur us combo ka gift-pack photo dikhta hai.
   ═══════════════════════════════════════════════════════════ */

export const gifting = {
  // Doosra option jo discuss hua tha: "This Rakhi, gift your family"
  heading: "This Rakhi, gift your sister",
  line: "Pick your flavours and we will pack them into a gift box.",
  /** Jab poore flavours na chune gaye hon */
  emptyLine: "Pick two flavours.",
  ctaLabel: "Add gift box to cart",
  addedLabel: "Added",

  /**
   * Ek gift box mein theek 2 flavours aate hain.
   *
   * `maxFlavours` — itne chun lene ke baad baaki tags band ho jaate hain.
   * `minFlavours` — itne se kam pe "Add gift box" button band rehta hai.
   *
   * Dono 2 isliye hain kyunki gift-pack ki photos sirf jodi ki hain
   * (acacia-tulsi, barseem-multifloral...). Single flavour ki photo
   * aane par `minFlavours` 1 kar sakte ho.
   */
  maxFlavours: 2,
  minFlavours: 2,
  limitNote: "A gift box holds exactly two flavours.",
  /** Cart aur order mein gift box ka naam */
  cartLabel: "Gift Box",

  /**
   * Combo ki photo ka path apne aap ban jaata hai — chune hue products ke
   * slug alphabetical order mein, hyphen se jude hue:
   *
   *   Acacia + Tulsi        → /images/gifting/acacia-tulsi.webp
   *   Barseem + Multifloral → /images/gifting/barseem-multifloral.webp
   *
   * Bas is naming se files daal do, aur kuch karne ki zarurat nahi.
   * Kisi ek combo ki file ka naam alag hai to neeche override daal do.
   */
  imageExtension: "webp",
  imageOverrides: {} as Record<string, string>,
} as const;

/* ═══════════════════════════════════════════════════════════
   OUR STORY
   Structure: heading + 2 paragraph → photo →
   ek bada statement sentence → ek closing paragraph
   ═══════════════════════════════════════════════════════════ */

/**
 * DRAFT copy.
 *
 * Ye sab aapke bottle label (RAW, SINGLE ORIGIN, 100% Natural, No Added
 * Sugar, Unfiltered, Sustainably Sourced), logo ki line "from the forest
 * of India", aur homepage ki "Harvested by a Padma Shri awardee" se banaya
 * hai — koi nayi baat apne se nahi jodi. Apne shabdon mein badal lena.
 */
export const story = {
  heading: "Our Story",
  /** 2 paragraph, har ek ~50-60 shabd. Ye bade size (23.8px) mein dikhenge. */
  intro: [
    "Tesu started with one stubborn idea — that honey should reach you exactly as the bees made it. Nothing heated, nothing filtered, nothing added. We work with beekeepers across India's forests and collect each variety in its own season, in small batches.",
    "Every jar is single origin. Tulsi from basil groves, Acacia from the foothills, Barseem from clover fields, and Multifloral from whatever the forest happens to be flowering that month.",
  ],
  imageWide: "/images/story-wide.webp",
  imageTall: "/images/story-tall.webp",
  imageAlt: "Tesu honey jars with the blossoms each variety comes from",
  /**
   * Ye Hester ka signature move hai — ek poora vaakya heading ke size mein.
   * Yahan brand ki sabse strong baat likhni hai. Lamba ho sakta hai.
   */
  statement:
    "Raw honey crystallises, settles, and tastes a little different from one harvest to the next. We could process all of that away — but then it would not be honey anymore.",
  /** Statement ke neeche ek normal paragraph */
  closing:
    "Harvested under the guidance of a Padma Shri awardee and packed in Indore, Madhya Pradesh. That is the whole supply chain — a forest, a beekeeper, and a jar.",
  /**
   * Bottle ke label pe chhape hue chaar claims. Page pe ek saaf line mein
   * dikhte hain. Koi bhi hatana ho to list se nikal do.
   */
  facts: [
    "100% Natural",
    "No Added Sugar",
    "Unfiltered",
    "Sustainably Sourced",
  ],
} as const;

/* ═══════════════════════════════════════════════════════════
   RECIPES  (abhi hidden — features.recipes dekho)
   ═══════════════════════════════════════════════════════════ */

export const recipesPage = {
  heading: "Recipes",
  intro: "TODO: One line intro (optional — can be left empty).",
} as const;

/* ═══════════════════════════════════════════════════════════
   SHOP / CART / CHECKOUT ka saara text
   ═══════════════════════════════════════════════════════════ */

export const shopCopy = {
  heading: "Shop",
  addToCart: "Add to cart",
  added: "Added",
  soldOut: "Sold out",
  onlyNAvailable: (n: number) => `Only ${n} available`,
  /** Jab backend tak na pahuncha jaa sake — khaali grid se behtar hai ki wajah likhi ho */
  unavailable: "Our shop is briefly unavailable. Please try again in a moment.",
} as const;

export const cartCopy = {
  heading: "Cart",
  empty: "Your cart is empty.",
  shopNow: "Shop now",
  remove: "Remove",
  subtotal: "Subtotal",
  shipping: "Shipping",
  free: "Free",
  freeShippingHint: (amount: string) => `Free shipping over ${amount}`,
  total: "Total",
  checkout: "Checkout",
  decrease: "Decrease quantity",
  increase: "Increase quantity",
} as const;

export const checkoutCopy = {
  heading: "Checkout",
  fields: {
    name: "Full name",
    email: "Email",
    phone: "Phone",
    address: "Address",
    city: "City",
    pincode: "PIN code",
  },
  orderHeading: "Your order",
  subtotal: "Subtotal",
  shipping: "Shipping",
  free: "Free",
  total: "Total",
  pay: "Pay",
  working: "Please wait…",
  errors: {
    generic: "Something went wrong. Please try again.",
    scriptFailed: "The payment window could not load. Check your connection.",
    verifyFailed:
      "Your payment went through but we could not verify it. Please contact us right away.",
  },
  /** Form validation ke messages */
  invalid: {
    name: "Please enter your full name.",
    email: "Please enter a valid email address.",
    phone: "Enter a 10-digit mobile number.",
    address: "Please enter your full address.",
    city: "Please enter your city.",
    pincode: "Enter a 6-digit PIN code.",
  },
} as const;

export const orderConfirmedCopy = {
  title: "Order confirmed",
  heading: "Thank you",
  line: "We have received your order. A confirmation email is on its way.",
  /**
   * Pehle yahan Razorpay ki payment id dikhti thi. Ab apna order number
   * dikhta hai (TESU-25-26-0001) — customer ke liye bhi aasan hai aur
   * support ke liye bhi, kyunki admin portal isi se dhoondhta hai.
   */
  reference: "Order number",
  questions: "Any questions? Write to us at",
  continueShopping: "Continue shopping",
} as const;
