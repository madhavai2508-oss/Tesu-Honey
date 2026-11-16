import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Nav } from "../../components/Nav";
import { SiteFooter } from "../../components/footer/SiteFooter";
import { JsonLd } from "../../components/seo/JsonLd";
import { ORG_ID, abs, breadcrumbLd, social } from "../../seo";
import { guideBySlug, guides } from "../guides";
import { Inline } from "../inline";

/**
 * One article of the honey guide. Each has its own title and description,
 * Article data for Google, a breadcrumb, links to the honey pages it talks
 * about, and a call to action. Only the listed slugs exist (real 404 for any
 * other).
 */
export const dynamicParams = false;

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return guides.map((g) => ({ slug: g.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const g = guideBySlug(slug);
  if (!g) notFound();
  const path = `/guide/${slug}`;
  return {
    title: g.metaTitle,
    description: g.description,
    alternates: { canonical: path },
    ...social(path, "default", "Dihat honey"),
    openGraph: {
      ...social(path, "default", "Dihat honey").openGraph,
      type: "article",
      publishedTime: g.updated,
      modifiedTime: g.updated,
    },
  };
}

export default async function GuidePage({ params }: Params) {
  const { slug } = await params;
  const g = guideBySlug(slug);
  if (!g) notFound();
  const path = `/guide/${slug}`;
  const related = g.related.flatMap((s) => guideBySlug(s) ?? []);

  return (
    <>
      <Nav />
      <JsonLd
        data={[
          breadcrumbLd([
            { name: "Home", path: "/" },
            { name: "Our honey", path: "/honey" },
            { name: g.title, path },
          ]),
          {
            "@context": "https://schema.org",
            "@type": "Article",
            "@id": `${abs(path)}#article`,
            mainEntityOfPage: abs(path),
            headline: g.metaTitle,
            description: g.description,
            image: [abs("/images/og/default.jpg")],
            datePublished: g.updated,
            dateModified: g.updated,
            inLanguage: "en-IN",
            author: { "@id": ORG_ID },
            publisher: { "@id": ORG_ID },
          },
        ]}
      />
      <main className="dn-shop gd">
        <nav aria-label="Breadcrumb" className="hp-crumbs">
          <ol>
            <li>
              <Link href="/">Home</Link>
            </li>
            <li>
              <Link href="/honey#guide">Our honey</Link>
            </li>
          </ol>
        </nav>

        <article className="gd-article">
          <header>
            <p className="hp-eyebrow">Honey guide · {g.minutes} min read</p>
            <h1 className="sx-title gd-h1">{g.title}</h1>
            <p className="gd-lead">
              <Inline text={g.lead} />
            </p>
          </header>

          {g.blocks.map((b) => (
            <section key={b.h} className="gd-block">
              <h2 className="sx-title gd-h2">{b.h}</h2>
              {b.p?.map((t) => (
                <p key={t.slice(0, 30)}>
                  <Inline text={t} />
                </p>
              ))}
              {b.ul && (
                <ul>
                  {b.ul.map((t) => (
                    <li key={t.slice(0, 30)}>
                      <Inline text={t} />
                    </li>
                  ))}
                </ul>
              )}
              {b.ol && (
                <ol>
                  {b.ol.map((t) => (
                    <li key={t.slice(0, 30)}>
                      <Inline text={t} />
                    </li>
                  ))}
                </ol>
              )}
            </section>
          ))}

          <aside className="gd-cta" aria-label="Next step">
            <p>{g.cta.text}</p>
            <Link href={g.cta.href} className="sx-btn sx-btn-primary sx-btn-lg">
              {g.cta.label}
            </Link>
          </aside>

          {related.length > 0 && (
            <section className="gd-block" aria-labelledby="gd-more">
              <h2 id="gd-more" className="sx-title gd-h2">
                Keep reading
              </h2>
              <ul className="gd-related">
                {related.map((r) => (
                  <li key={r.slug}>
                    <Link href={`/guide/${r.slug}`}>
                      <strong>{r.title}</strong>
                      <span>{r.description}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </article>
      </main>
      <SiteFooter />
    </>
  );
}
