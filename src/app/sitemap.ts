import type { MetadataRoute } from "next";

import { api, safeRead } from "@/lib/api";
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

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const posts = await safeRead(api.blogPosts(), [], "Sitemap blog posts");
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
    "/blog",
    ...posts.map((b) => `/blog/${b.slug}`),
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
