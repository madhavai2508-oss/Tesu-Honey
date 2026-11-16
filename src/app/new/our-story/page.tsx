import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { Nav } from "../components/Nav";
import { SiteFooter } from "../components/footer/SiteFooter";
import { Reveal } from "../components/Reveal";
import {
  beginning,
  chapters,
  closing,
  collection,
  hero,
  inspiration,
  method,
  partners,
  principles,
  timeline,
  trace,
} from "./story-content";

/**
 * OUR STORY: /our-story
 *
 * Rebuilt from the team handoff (14 Nov 2026). Words and photos are in `story-content.ts`;
 * styles are the `os-*` set in `story.css`. Headings are the brand serif, everything else Inter,
 * from the shared type tokens.
 */
export const metadata: Metadata = {
  title: "Our Story: Every Drop Has a Story",
  description:
    "DIHAT began with a return to the village and grew through four people who saw what rural India could bring to the world, one jar of honey at a time.",
  alternates: { canonical: "https://dihat.in/our-story" },
};

export default function OurStoryPage() {
  return (
    <>
      <Nav />
      <main className="dn-shop os">
        {/* ── Hero ── */}
        <header className="os-hero">
          <Image className="os-hero__img" src={hero.image} alt={hero.imageAlt} fill sizes="100vw" priority />
          <div className="os-hero__shade" aria-hidden />
          <div className="os-wrap os-hero__body">
            <p className="os-eyebrow os-eyebrow--light">{hero.eyebrow}</p>
            <h1 className="os-hero__title">{hero.title}</h1>
            <p className="os-hero__intro">{hero.intro}</p>
            <ul className="os-hero__facts">
              {hero.facts.map((f) => (
                <li key={f.label}>
                  <strong>{f.value}</strong>
                  <span>{f.label}</span>
                </li>
              ))}
            </ul>
          </div>
        </header>

        {/* ── Chapter links ── */}
        <nav className="os-chapters" aria-label="On this page">
          <ul className="os-wrap">
            {chapters.map((c) => (
              <li key={c.id}>
                <a href={`#${c.id}`}>{c.label}</a>
              </li>
            ))}
          </ul>
        </nav>

        {/* ── The beginning ── */}
        <section id={beginning.id} className="os-section os-wrap os-split" aria-labelledby="os-beginning-h">
          <Reveal once className="os-split__text">
            <p className="os-eyebrow">{beginning.eyebrow}</p>
            <h2 id="os-beginning-h" className="os-h2">{beginning.title}</h2>
            {beginning.paragraphs.map((p) => (
              <p key={p} className="os-p">{p}</p>
            ))}
          </Reveal>
          <Reveal once className="os-split__media">
            <figure className="os-figure">
              <Image src={beginning.image} alt={beginning.imageAlt} fill sizes="(min-width: 900px) 520px, 100vw" />
            </figure>
            <p className="os-caption">{beginning.caption}</p>
          </Reveal>
        </section>

        {/* ── Journey ── */}
        <section className="os-band os-section" aria-labelledby="os-timeline-h">
          <div className="os-wrap">
            <Reveal once>
              <p className="os-eyebrow">{timeline.eyebrow}</p>
              <h2 id="os-timeline-h" className="os-h2">{timeline.title}</h2>
            </Reveal>
            <ol className="os-timeline">
              {timeline.steps.map((s) => (
                <li key={s.when}>
                  <Reveal once>
                    <p className="os-timeline__when">{s.when}</p>
                    <h3 className="os-h3">{s.title}</h3>
                    <p className="os-p">{s.text}</p>
                  </Reveal>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* ── Four partners ── */}
        <section id={partners.id} className="os-section os-wrap" aria-labelledby="os-partners-h">
          <Reveal once>
            <p className="os-eyebrow">{partners.eyebrow}</p>
            <h2 id="os-partners-h" className="os-h2">{partners.title}</h2>
            <p className="os-p os-p--lead">{partners.intro}</p>
          </Reveal>
          <ul className="os-people">
            {partners.people.map((p) => (
              <li key={p.name}>
                <Reveal once>
                  <div className="os-person__photo">
                    {p.photo ? (
                      <Image src={p.photo} alt={p.name} fill sizes="(min-width: 900px) 260px, 50vw" />
                    ) : (
                      // No portrait yet: a quiet monogram. Add `photo` in story-content.ts and it is replaced.
                      <span aria-hidden>{p.initials}</span>
                    )}
                  </div>
                  <h3 className="os-h3">{p.name}</h3>
                  <p className="os-p">{p.text}</p>
                </Reveal>
              </li>
            ))}
          </ul>
        </section>

        {/* ── Our inspiration ── */}
        <section id={inspiration.id} className="os-band os-section" aria-labelledby="os-insp-h">
          <div className={`os-wrap ${inspiration.photo ? "os-split" : "os-narrow"}`}>
            <Reveal once>
              <p className="os-eyebrow">{inspiration.eyebrow}</p>
              <h2 id="os-insp-h" className="os-h2">{inspiration.title}</h2>
              {inspiration.paragraphs.map((p) => (
                <p key={p} className="os-p">{p}</p>
              ))}
              <p className="os-caption">{inspiration.caption}</p>
              <Link href={inspiration.linkHref} className="os-link">
                {inspiration.linkLabel} →
              </Link>
            </Reveal>
            {inspiration.photo && (
              <Reveal once>
                <figure className="os-figure os-figure--wide">
                  <Image src={inspiration.photo} alt={inspiration.caption} fill sizes="(min-width: 900px) 520px, 100vw" />
                </figure>
              </Reveal>
            )}
          </div>
        </section>

        {/* ── Method ── */}
        <section id={method.id} className="os-section os-wrap" aria-labelledby="os-method-h">
          <Reveal once>
            <p className="os-eyebrow">{method.eyebrow}</p>
            <h2 id="os-method-h" className="os-h2">{method.title}</h2>
            <p className="os-p os-p--lead">{method.intro}</p>
          </Reveal>
          <ul className="os-steps">
            {method.steps.map((s) => (
              <li key={s.title}>
                <Reveal once>
                  <figure className="os-figure os-figure--card">
                    <Image src={s.image} alt={s.title} fill sizes="(min-width: 900px) 270px, 50vw" />
                  </figure>
                  <h3 className="os-h3">{s.title}</h3>
                  <p className="os-p">{s.text}</p>
                </Reveal>
              </li>
            ))}
          </ul>
        </section>

        {/* ── Principles ── */}
        <section className="os-band os-section" aria-labelledby="os-prin-h">
          <div className="os-wrap">
            <Reveal once>
              <p className="os-eyebrow">{principles.eyebrow}</p>
              <h2 id="os-prin-h" className="os-h2">{principles.title}</h2>
            </Reveal>
            <ul className="os-principles">
              {principles.items.map((p, i) => (
                <li key={p.title}>
                  <Reveal once>
                    <span className="os-principles__n">{String(i + 1).padStart(2, "0")}</span>
                    <h3 className="os-h3">{p.title}</h3>
                    <p className="os-p">{p.text}</p>
                  </Reveal>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Trace ── */}
        <section id={trace.id} className="os-section os-wrap os-narrow" aria-labelledby="os-trace-h">
          <Reveal once>
            <p className="os-eyebrow">{trace.eyebrow}</p>
            <h2 id="os-trace-h" className="os-h2">{trace.title}</h2>
            <p className="os-p os-p--lead">{trace.intro}</p>
            <ol className="os-trace">
              {trace.steps.map((s, i) => (
                <li key={s}>
                  <span>{i + 1}</span>
                  {s}
                </li>
              ))}
            </ol>
          </Reveal>
        </section>

        {/* ── Collection ── */}
        <section className="os-band os-section" aria-labelledby="os-coll-h">
          <div className="os-wrap">
            <Reveal once>
              <p className="os-eyebrow">{collection.eyebrow}</p>
              <h2 id="os-coll-h" className="os-h2">{collection.title}</h2>
              <p className="os-p os-p--lead">{collection.intro}</p>
            </Reveal>
            <ul className="os-honeys">
              {collection.honeys.map((h) => (
                <li key={h.name}>
                  <Link href={h.href} className="os-honey">
                    <figure className="os-figure os-figure--jar">
                      <Image src={h.image} alt={`${h.name} honey`} fill sizes="(min-width: 900px) 250px, 50vw" />
                    </figure>
                    <h3 className="os-h3">{h.name}</h3>
                    <p className="os-p">{h.note}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* ── Closing ── */}
        <section className="os-closing">
          <div className="os-wrap os-narrow">
            <h2 className="os-h2 os-h2--light">{closing.title}</h2>
            <p className="os-p os-p--light">{closing.text}</p>
            <div className="os-actions">
              <Link href={closing.primary.href} className="os-btn os-btn--solid">{closing.primary.label}</Link>
              <Link href={closing.secondary.href} className="os-btn os-btn--ghost">{closing.secondary.label}</Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
