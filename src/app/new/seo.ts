import { contact } from "./footer-content";

/**
 * ─────────────────────────────────────────────────────────────
 *  SEO — the facts search engines are told about Dihat
 * ─────────────────────────────────────────────────────────────
 *  One place for the site's address, the organisation record and the
 *  breadcrumb builder, so a phone number or address changed in
 *  `footer-content.ts` is changed for Google too.
 *
 *  Only facts already shown on the site go in here. In particular there are
 *  NO star ratings or review counts: Google penalises ratings that are not
 *  backed by real, visible customer reviews.
 *
 *  `socialProfiles` is empty on purpose. The footer's Instagram and Facebook
 *  links are placeholders (`https://instagram.com/`); put the real profile
 *  URLs here once they exist and they become the organisation's `sameAs`,
 *  which is how Google connects the website to its social accounts.
 * ─────────────────────────────────────────────────────────────
 */

export const SITE_URL = "https://dihat.in";
export const SITE_NAME = "Dihat";

/** Absolute URL for a site path or a /public file. */
export const abs = (path: string) => new URL(path, SITE_URL).toString();

/** Real profile URLs (https://instagram.com/<handle>, Facebook page, YouTube, ...). */
export const socialProfiles: string[] = [];

export const ORG_ID = `${SITE_URL}/#organization`;

export const organizationLd = {
  "@context": "https://schema.org",
  // Store: a seller of goods, which also lets Google treat the Indore address as a place.
  "@type": ["Organization", "Store"],
  "@id": ORG_ID,
  name: SITE_NAME,
  url: SITE_URL,
  logo: abs("/images/dihat-logo.png"),
  image: abs("/images/og/default.jpg"),
  description:
    "Dihat sells pure, natural, single-origin honey (Tulsi, Acacia, Multifloral and Barseem) from its own apiaries in rural India, packed in glass jars.",
  slogan: "Rooted in rural India",
  areaServed: { "@type": "Country", name: "India" },
  priceRange: "₹₹",
  knowsAbout: ["Honey", "Tulsi honey", "Acacia honey", "Multifloral honey", "Barseem honey", "Corporate honey gifts"],
  email: "sales@dihat.in",
  telephone: contact.phone,
  address: {
    "@type": "PostalAddress",
    streetAddress: "Plot No 50, behind C21 Mall, Commercial, Scheme 54 PU4",
    addressLocality: "Indore",
    addressRegion: "Madhya Pradesh",
    postalCode: "452010",
    addressCountry: "IN",
  },
  contactPoint: [
    {
      "@type": "ContactPoint",
      contactType: "customer service",
      telephone: contact.phone,
      email: "sales@dihat.in",
      areaServed: "IN",
      availableLanguage: ["English", "Hindi"],
    },
  ],
  ...(socialProfiles.length > 0 && { sameAs: socialProfiles }),
};

export const websiteLd = {
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  url: SITE_URL,
  name: SITE_NAME,
  alternateName: ["Dihat Honey", "dihat.in"],
  inLanguage: "en-IN",
  publisher: { "@id": ORG_ID },
};

/** Breadcrumb trail; `path` is a site path, "/" for the home page. */
export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: abs(item.path),
    })),
  };
}

/**
 * Social-preview (Open Graph + X/Twitter) settings for a page that has its own
 * image. A page's `openGraph` REPLACES the site default instead of adding to
 * it, so the site name, language and type must be repeated here or that page
 * loses them. The title and description are deliberately not set: Next then
 * uses the page's own, which is what should show when the link is shared.
 * `image` is a file name in /public/images/og/ (without ".jpg").
 */
export function social(path: string, image: string, alt: string) {
  const url = `/images/og/${image}.jpg`;
  return {
    openGraph: {
      type: "website" as const,
      url: path,
      siteName: SITE_NAME,
      locale: "en_IN",
      images: [{ url, width: 1200, height: 630, alt }],
    },
    twitter: { card: "summary_large_image" as const, images: [url] },
  };
}
