/**
 * ─────────────────────────────────────────────────────────────
 *  LANDING PAGE KA SAARA TEXT — ek hi jagah
 * ─────────────────────────────────────────────────────────────
 *  Design ko haath lagaye bina yahan sab badal sakte ho: brand ka
 *  naam, tagline, nav ke links, headline ki dono lines, description,
 *  aur CTA. Component sirf inhe padhte hain, apna text nahi rakhte.
 */

export const brandName = "dihat";
export const brandTagline = "rooted in rural india";

export const navigationItems = [
  { label: "home", href: "/new", active: true },
  { label: "our story", href: "/new#story" },
  { label: "our honey", href: "/new#honeys" },
  { label: "our beekeepers", href: "/new#story" },
  { label: "journal", href: "/new#story" },
] as const;

/** Headline do lines mein — doosri line ASLI italic mein chhapti hai */
export const heroLine1 = "rooted in";
export const heroLine2 = "rural india";

/** Teen chhoti lines — reference bhi teen hi lines rakhta hai */
export const heroDescription =
  "Pure honey from the heartlands, crafted by nature and nurtured by generations of beekeepers.";

export const ctaLabel = "explore our honey";
export const ctaHref = "/new#honeys";

/** Cart/account icons ke liye */
export const accountHref = "/admin/login";
export const cartHref = "/cart";

/* ═══════════════ GIFT BANNER ═══════════════ */
export const giftBanner = {
  eyebrow: "for every occasion",
  title: "the perfect gift",
  description: ["Thoughtfully packed. Honestly made.", "Gift the goodness of nature."],
  cta: "explore gift sets",
  href: "/new#honeys",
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
      { label: "our honeys", href: "/new#honeys" },
      { label: "gift sets", href: "/new#gift" },
      { label: "all products", href: "/new#honeys" },
    ],
  },
  {
    title: "company",
    links: [
      { label: "our story", href: "/new#story" },
      { label: "our beekeepers", href: "/new#story" },
      { label: "journal", href: "/new#story" },
      { label: "contact us", href: "mailto:sales@dihat.in" },
    ],
  },
  {
    title: "help",
    links: [
      { label: "faq", href: "/new#story" },
      { label: "shipping & returns", href: "/new#story" },
      { label: "terms & conditions", href: "/new#story" },
      { label: "privacy policy", href: "/new#story" },
    ],
  },
] as const;
