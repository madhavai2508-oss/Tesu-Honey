import type { Metadata } from "next";

import { api, safeRead } from "@/lib/api";
import { InfoShell } from "../components/info/InfoPage";
import { social } from "../seo";
import { BlogList } from "./blog-list";

/**
 * BLOG: /blog
 *
 * Posts written in the admin portal (Blog). Only published posts are listed. If the API cannot be
 * reached the page shows its empty state rather than failing.
 */
export const metadata: Metadata = {
  title: "Blog: Honey, Recipes & Stories from Our Apiaries",
  description: "Recipes, honey know-how and stories from the Dihat apiaries.",
  alternates: { canonical: "https://dihat.in/blog" },
  ...social("/blog", "default", "The Dihat blog"),
};

const fmt = (s: string | null) =>
  s ? new Date(s.endsWith("Z") ? s : `${s}Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" }) : "";

export default async function BlogPage() {
  const posts = await safeRead(api.blogPosts(), [], "Blog posts");

  return (
    <InfoShell eyebrow="Blog" title="From our apiaries" intro="Recipes, honey know-how and stories from the people who make it.">
      {posts.length === 0 ? (
        <p className="dn-blog__empty">No posts yet. Please check back soon.</p>
      ) : (
        <BlogList items={posts.map((p) => ({ ...p, dateLabel: fmt(p.publishedAt) }))} />
      )}
    </InfoShell>
  );
}
