import type { MetadataRoute } from "next";

import { honeys } from "./new/honeys";
import { GUIDE_UPDATED, guides } from "./new/guide/guides";

/**
 * sitemap.xml
 *
 * Only pages worth finding in a search: the home page, the four honey pages,
 * the honey guide, gifting, the story and about pages, and the help pages. Cart, checkout,
 * orders and admin are left out on purpose (see robots.ts).
 *
 * `lastModified` is a fixed date, not `new Date()`. With `new Date()` every
 * deploy stamped every page as "changed today", and Google learns to ignore
 * the dates of a sitemap that always says so. Change CONTENT_UPDATED when the
 * words on these pages really change. `changeFrequency` and `priority` are
 * not written: Google ignores both.
 */
const CONTENT_UPDATED = new Date("2026-11-12");
const GUIDES_UPDATED = new Date(GUIDE_UPDATED);

export default function sitemap(): MetadataRoute.Sitemap {
  const base = "https://dihat.in";
  const paths = [
    "",
    ...honeys.map((h) => `/honey/${h.slug}`),
    "/honey",
    ...guides.map((g) => `/guide/${g.slug}`),
    "/shop",
    "/gifting",
    "/gifting/corporate",
    "/our-story",
    "/our-inspiration",
    "/faq",
    "/shipping-returns",
    "/contact",
    "/terms",
    "/privacy",
  ];

  return paths.map((path) => ({
    url: `${base}${path}`,
    lastModified: path.startsWith("/guide") ? GUIDES_UPDATED : CONTENT_UPDATED,
  }));
}
