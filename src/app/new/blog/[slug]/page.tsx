import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { api, ApiError, type BlogPost } from "@/lib/api";
import { InfoShell } from "../../components/info/InfoPage";
import { social } from "../../seo";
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

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const post = await load(slug);
  return {
    title: post.title,
    description: post.excerpt ?? undefined,
    alternates: { canonical: `https://dihat.in/blog/${post.slug}` },
    ...social(`/blog/${post.slug}`, "default", post.title),
  };
}

export default async function BlogPostPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const post = await load(slug);
  const cover = safeUrl(post.coverImageUrl);
  const date = post.publishedAt
    ? new Date(post.publishedAt.endsWith("Z") ? post.publishedAt : `${post.publishedAt}Z`).toLocaleDateString("en-IN", { day: "numeric", month: "long", year: "numeric" })
    : "";

  return (
    <InfoShell
      eyebrow={date ? `Blog · ${date}` : "Blog"}
      title={post.title}
      intro={post.excerpt ?? undefined}
      aside={
        cover ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin-uploaded or pasted picture, host unknown
          <img className="dn-blog__hero" src={cover} alt="" />
        ) : undefined
      }
    >
      <article className="dn-blog__post">
        <BlogBody body={post.body} cover={cover} />
        <p className="dn-blog__back"><Link href="/blog">&larr; All posts</Link></p>
      </article>
    </InfoShell>
  );
}
