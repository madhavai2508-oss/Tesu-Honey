"use client";

import Link from "next/link";
import { useState } from "react";

import type { BlogPostSummary } from "@/lib/api";
import { safeUrl } from "./blog-body";

/** A list row: the post plus its date already formatted on the server (a date formatted in the browser can differ and break hydration). */
export type BlogListItem = BlogPostSummary & { dateLabel: string };

/**
 * The blog's own search. Every word typed must appear in the title, subtitle or keywords of a post (any case, any
 * language), so "honey crystal" finds a post titled "Does Pure Honey Crystallize?". Shown once there is more than one post.
 */
export function BlogList({ items }: { items: BlogListItem[] }) {
  const [q, setQ] = useState("");
  const words = q.toLowerCase().split(/\s+/).filter(Boolean);
  const shown = words.length
    ? items.filter((p) => {
        const text = `${p.title} ${p.excerpt ?? ""} ${p.keywords ?? ""}`.toLowerCase();
        return words.every((w) => text.includes(w));
      })
    : items;

  return (
    <>
      {items.length > 1 && (
        <div className="dn-blog__search">
          <label htmlFor="blog-search" className="sr-only">Search posts</label>
          <input
            id="blog-search"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search posts"
            autoComplete="off"
          />
        </div>
      )}

      {shown.length === 0 ? (
        <p className="dn-blog__empty" role="status">No posts match &ldquo;{q.trim()}&rdquo;.</p>
      ) : (
        <ul className="dn-blog__grid">
          {shown.map((p) => {
            const cover = safeUrl(p.coverImageUrl);
            return (
              <li key={p.slug}>
                <Link href={`/blog/${p.slug}`} className="dn-blog__card">
                  <span className="dn-blog__cover">
                    {cover ? (
                      // eslint-disable-next-line @next/next/no-img-element -- admin-uploaded or pasted picture, host unknown
                      <img src={cover} alt={p.coverImageAlt ?? ""} loading="lazy" />
                    ) : null}
                  </span>
                  <span className="dn-blog__date">{p.dateLabel}</span>
                  <span className="dn-blog__title">{p.title}</span>
                  {p.excerpt ? <span className="dn-blog__excerpt">{p.excerpt}</span> : null}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
