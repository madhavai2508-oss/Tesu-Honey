import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { api, ApiError, type BlogPost } from "@/lib/api";
import { InfoShell } from "../../components/info/InfoPage";
import { JsonLd } from "../../components/seo/JsonLd";
import { abs, breadcrumbLd, ORG_ID, SITE_NAME, SITE_URL } from "../../seo";
import { BlogBody, safeUrl } from "../blog-body";

/** One post: /blog/<slug>. A draft, a removed post or a wrong address is a plain 404. */
async function load(slug: string): Promise<BlogPost> {
  try {
    return await api.blogPost(slug);
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) notFound();
    throw e;
  }
}

/** The API sends UTC without a "Z"; search engines want a full ISO date. */
const iso = (s: string | null) => (s ? (/[zZ]|[+-]\d\d:\d\d$/.test(s) ? s : `${s}Z`) : undefined);

/**
 * What search engines and link previews see. Each search field set in the admin wins; when it is empty the post's
 * own title, subtitle and cover are used, so a post with no extra effort is still complete.
 */
export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await load(slug);
  const title = post.seoTitle || post.title;
  const description = post.seoDescription || post.excerpt || undefined;
  const cover = safeUrl(post.coverImageUrl);
  const image = cover
    ? { url: abs(cover), alt: post.coverImageAlt || post.title }
    : { url: abs("/images/og/default.jpg"), width: 1200, height: 630, alt: post.title };
  const keywords = post.keywords?.split(",").map((k) => k.trim()).filter(Boolean);

  return {
    title,
    description,
    ...(keywords?.length ? { keywords } : {}),
    alternates: { canonical: `${SITE_URL}/blog/${post.slug}` },
    // "Hide from search engines" in the admin. Links on the page may still be followed.
    ...(post.noIndex ? { robots: { index: false, follow: true } } : {}),
    // A page's own openGraph REPLACES the site default, so the site name and language are repeated (see seo.ts).
    openGraph: {
      type: "article",
      url: `/blog/${post.slug}`,
      siteName: SITE_NAME,
      locale: "en_IN",
      title,
      description,
      publishedTime: iso(post.publishedAt),
      modifiedTime: iso(post.updatedAt),
      images: [image],
    },
    twitter: { card: "summary_large_image", title, description, images: [image.url] },
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await load(slug);
  const cover = safeUrl(post.coverImageUrl);
  const url = `${SITE_URL}/blog/${post.slug}`;
  const date = post.publishedAt
    ? new Date(iso(post.publishedAt)!).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
    : "";

  return (
    <InfoShell
      eyebrow={date ? `Blog · ${date}` : "Blog"}
      title={post.title}
      intro={post.excerpt ?? undefined}
      aside={
        cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin-uploaded or pasted picture, host unknown
          <img className="dn-blog__hero" src={cover} alt={post.coverImageAlt ?? ""} />
        ) : undefined
      }
    >
      <JsonLd
        data={[
          {
            "@context": "https://schema.org",
            "@type": "BlogPosting",
            "@id": `${url}#post`,
            mainEntityOfPage: { "@type": "WebPage", "@id": url },
            headline: post.title.slice(0, 110), // Google reads at most 110 characters
            description: post.seoDescription || post.excerpt || undefined,
            image: [cover ? abs(cover) : abs("/images/og/default.jpg")],
            datePublished: iso(post.publishedAt),
            dateModified: iso(post.updatedAt),
            keywords: post.keywords || undefined,
            author: { "@id": ORG_ID },
            publisher: { "@id": ORG_ID },
          },
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Blog", path: "/blog" },
            { name: post.title, path: `/blog/${post.slug}` },
          ]),
        ]}
      />
      <article className="dn-blog__post">
        <BlogBody body={post.body} cover={cover} />
        <p className="dn-blog__back"><Link href="/blog">&larr; All posts</Link></p>
      </article>
    </InfoShell>
  );
}
