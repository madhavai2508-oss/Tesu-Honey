/**
 * ─────────────────────────────────────────────────────────────
 *  LANDING PAGE KA SAARA TEXT — ek hi jagah
 * ─────────────────────────────────────────────────────────────
 *  Design ko haath lagaye bina yahan sab badal sakte ho: brand ka
 *  naam, tagline, nav ke links, headline ki dono lines, description,
 *  aur CTA. Component sirf inhe padhte hain, apna text nahi rakhte.
 */

export const brandName = "dihat";
export const brandTagline = "Rooted in rural India";

/**
 * Site ki EK nav — `SiteHeader` (har page pe), mobile menu aur footer
 * teeno yahi list padhte hain.
 *
 * "Our honeys" aur "Gift packs" PAGE NAHI HAIN — landing page ke do
 * section hain. Isliye href `/` se shuru hote hain, sirf `#our-honeys`
 * nahi: cart ya our-story pe khade hokar `#our-honeys` dabane se
 * browser USI page pe wo id dhoondta hai, milti nahi, aur kuch nahi
 * hota. `/#our-honeys` hamesha landing ke us section pe le jaata hai.
 *
 * Dono ke liye alag route BANANA NAHI hai — `/our-honeys` ya
 * `/gift-packs` maujood nahi hone chahiye.
 *
 * `active` yahan se hata diya gaya. Wo "Home" pe hardcoded `true` tha,
 * yaani cart, orders aur our-story — har page khud ko homepage bata
 * raha tha. Ab `SiteHeader` router se poochta hai.
 *
 * "our beekeepers" aur "journal" hata diye — un dono ka koi page ya
 * section hai hi nahi.
 */
export const navigationItems = [
  { label: "Home", href: "/" },
  { label: "Our story", href: "/our-story" },
  { label: "Our inspiration", href: "/our-inspiration" },
  { label: "Our honey", href: "/honey" },
  { label: "Shop", href: "/shop" },
  { label: "Gifting", href: "/gifting" },
  { label: "Blog", href: "/blog" },
  { label: "Contact", href: "/contact" },
] as const;

/** Headline do lines mein — doosri line ASLI italic mein chhapti hai */
export const heroLine1 = "rooted in";
export const heroLine2 = "rural india";

/** Teen chhoti lines — reference bhi teen hi lines rakhta hai */
export const heroDescription =
  "Pure honey from the heartlands, crafted by nature and nurtured by generations of beekeepers.";

export const ctaLabel = "Explore our honey";
export const ctaHref = "#our-honeys";

/** Cart/account icons ke liye */
export const accountHref = "/admin/login";
export const cartHref = "/cart";

/* ═══════════════ GIFT BANNER ═══════════════ */
export const giftBanner = {
  eyebrow: "for every occasion",
  title: "the perfect gift",
  description: ["Thoughtfully packed. Honestly made.", "Gift the goodness of nature."],
  cta: "explore gift sets",
  href: "#our-honeys",
};

/* ═══════════════ FOOTER ═══════════════ */
export const footerBrand = {
  description: ["Pure honey from the heartlands of India,", "made with care, by nature."],
  instagram: "https://instagram.com/",
  facebook: "https://facebook.com/",
  email: "mailto:sales@dihat.in",
};

export const footerSections = [
  {
    title: "shop",
    links: [
      { label: "our honeys", href: "#honeys" },
      { label: "gift sets", href: "#gift" },
      { label: "all products", href: "#honeys" },
    ],
  },
  {
    title: "company",
    links: [
      { label: "our story", href: "#story" },
      { label: "our beekeepers", href: "#story" },
      { label: "journal", href: "#story" },
      { label: "contact us", href: "/contact" },
    ],
  },
  {
    title: "help",
    links: [
      { label: "faq", href: "/faq" },
      { label: "shipping & returns", href: "/shipping-returns" },
      { label: "terms & conditions", href: "/terms" },
      { label: "privacy policy", href: "/privacy" },
    ],
  },
] as const;
