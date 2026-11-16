import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { Nav } from "../components/Nav";
import { SiteFooter } from "../components/footer/SiteFooter";
import { Reveal } from "../components/Reveal";
import { Stagger } from "../components/motion/Stagger";
import { CountUp } from "../components/about/CountUp";
import { social } from "../seo";
import { AwardsGallery } from "../components/about/AwardsGallery";
import {
  awardCategories,
  awards,
  closing,
  hero,
  journey,
  method,
  principles,
  pull,
  stats,
  story,
  team,
  type Figure,
} from "./profile-content";

/**
 * OUR INSPIRATION: /our-inspiration (also served at /about-us and /about, which are re-exports, never redirects)
 *
 * The owner's own About page, in Dihat's look: hero, counters, his story,
 * a pull quote, the method with six figures, three principles, the journey,
 * awards and recognition, the core team, and a closing line. Words and
 * photos live in `profile-content.ts` (every photo is a placeholder until
 * the file is added there); styles are the `ab-*` set in `about.css`, shared
 * with /our-story.
 */
export const metadata: Metadata = {
  title: "Our Inspiration: Hukumchand Patidar, Padma Shri Awardee",
  description:
    "Hukumchand Patidar, Padma Shri awardee and organic farming pioneer from Jhalawar, Rajasthan: a Class 10 dropout whose farm exports to 28 nations.",
  alternates: { canonical: "https://dihat.in/our-inspiration" },
  ...social("/our-inspiration", "about", "Hukumchand Patidar, Padma Shri 2019"),
};

/** A figure that counts up when it has a number, plain text when it is a range. */
function Fig({ fig }: { fig: Figure }) {
  return fig.to !== undefined ? (
    <CountUp to={fig.to} prefix={fig.prefix} suffix={fig.suffix} />
  ) : (
    <>{fig.text}</>
  );
}

/** A photo, or a quiet placeholder block until the file is supplied. */
function Photo({
  src,
  alt,
  sizes,
  mark,
  focus,
}: {
  src: string | null;
  alt: string;
  sizes: string;
  mark: React.ReactNode;
  /** CSS object-position of the crop */
  focus?: string;
}) {
  return src ? (
    <Image src={src} alt={alt} fill sizes={sizes} style={focus ? { objectPosition: focus } : undefined} />
  ) : (
    <div className="ab-ph" aria-hidden>
      {mark}
    </div>
  );
}

const initials = (name: string) =>
  name
    .split(" ")
    .map((w) => w[0])
    .slice(0, 2)
    .join("");

export default function AboutPage() {
  return (
    <>
      <Nav />
      <main className="dn-shop ab">
        {/* ── Hero ── */}
        <header className="ab-hero ab-hero--center">
          <Image className="ab-hero__img" src={hero.image} alt={hero.imageAlt} fill sizes="100vw" loading="eager" fetchPriority="high" />
          <div className="ab-hero__shade" aria-hidden />
          <div className="ab-wrap ab-hero__body">
            <p className="ab-eyebrow ab-in" style={{ "--d": "0ms" } as React.CSSProperties}>
              {hero.place}
            </p>
            <h1 className="sx-title ab-hero__title ab-in" style={{ "--d": "90ms" } as React.CSSProperties}>
              {hero.first} <em>{hero.last}</em>
            </h1>
            <ul className="ab-hero__badges ab-in" style={{ "--d": "190ms" } as React.CSSProperties}>
              {hero.badges.map((b) => (
                <li key={b}>{b}</li>
              ))}
            </ul>
            <p className="ab-hero__line ab-in" style={{ "--d": "290ms" } as React.CSSProperties}>
              &ldquo;{hero.quote}&rdquo;
            </p>
          </div>
        </header>

        {/* ── Counters ── */}
        <section className="ab-stats" aria-label="At a glance">
          <ul className="ab-wrap ab-stats__row">
            {stats.map((s) => (
              <li key={s.unit + s.note}>
                <p className="ab-stats__num">
                  <Fig fig={s.fig} />
                </p>
                <p className="ab-stats__unit">{s.unit}</p>
                <p className="ab-stats__label">{s.note}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* ── His story ── */}
        <section className="ab-section ab-wrap" aria-labelledby="ab-p-story">
          <Reveal once className="ab-head ab-head--left">
            <p className="ab-eyebrow ab-eyebrow--dark">{story.eyebrow}</p>
            <h2 id="ab-p-story" className="sx-title ab-h2">
              {story.title}
            </h2>
          </Reveal>
          <div className="ab-story ab-story--profile">
            <Reveal once className="ab-story__photo">
              <figure className="ab-frame ab-frame--tall">
                <Photo
                  src={story.image}
                  alt={story.imageAlt}
                  focus={story.focus}
                  sizes="(min-width: 900px) 440px, 100vw"
                  mark={<span className="ab-ph__word">Padma Shri</span>}
                />
                <figcaption className="ab-frame__tags">
                  {story.tags.map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </figcaption>
              </figure>
            </Reveal>
            <Reveal once>
              <div className="ab-prose">
                {story.paragraphs.map((p) => (
                  <p key={p.slice(0, 24)}>{p}</p>
                ))}
              </div>
            </Reveal>
          </div>
        </section>

        {/* ── Pull quote ── */}
        <section className="ab-band ab-quote" aria-label="In his words">
          <Reveal once className="ab-wrap ab-quote__body">
            <span className="ab-quote__mark" aria-hidden>
              &ldquo;
            </span>
            <blockquote>
              <p>{pull.quote}</p>
              <footer>{pull.by}</footer>
            </blockquote>
          </Reveal>
        </section>

        {/* ── The method ── */}
        <section className="ab-section ab-wrap" aria-labelledby="ab-p-method">
          <Reveal once className="ab-head ab-head--left">
            <p className="ab-eyebrow ab-eyebrow--dark">{method.eyebrow}</p>
            <h2 id="ab-p-method" className="sx-title ab-h2">
              {method.title}
            </h2>
          </Reveal>
          <Reveal once>
            <div className="ab-prose ab-prose--wide">
              {method.paragraphs.map((p) => (
                <p key={p.slice(0, 24)}>{p}</p>
              ))}
            </div>
          </Reveal>
          <Stagger as="ul" className="ab-figs" gap={0.07}>
            {method.figures.map((f) => (
              <li key={f.label} className="ab-fig">
                <p className="ab-fig__num">
                  <Fig fig={f.fig} />
                </p>
                <p className="ab-fig__label">{f.label}</p>
                <p className="ab-fig__note">{f.note}</p>
              </li>
            ))}
          </Stagger>
        </section>

        {/* ── Principles ── */}
        <section className="ab-band" aria-labelledby="ab-p-principles">
          <div className="ab-wrap ab-section">
            <Reveal once className="ab-head">
              <p className="ab-eyebrow ab-eyebrow--dark">{principles.eyebrow}</p>
              <h2 id="ab-p-principles" className="sx-title ab-h2">
                {principles.title}
              </h2>
            </Reveal>
            <Stagger as="ul" className="ab-cards" gap={0.1}>
              {principles.items.map((p) => (
                <li key={p.n} className="ab-card">
                  <p className="ab-card__n">{p.n}</p>
                  <h3 className="ab-h3">{p.title}</h3>
                  <p className="ab-copy">{p.copy}</p>
                </li>
              ))}
            </Stagger>
          </div>
        </section>

        {/* ── The journey ── */}
        <section className="ab-section ab-wrap" aria-labelledby="ab-p-journey">
          <Reveal once className="ab-head ab-head--left">
            <p className="ab-eyebrow ab-eyebrow--dark">{journey.eyebrow}</p>
            <h2 id="ab-p-journey" className="sx-title ab-h2">
              {journey.title}
            </h2>
          </Reveal>
          <Stagger as="ol" className="ab-timeline ab-timeline--wide" gap={0.08}>
            {journey.entries.map((e) => (
              <li key={e.year}>
                <p className="ab-timeline__year">{e.year}</p>
                <p className="ab-copy ab-timeline__copy">{e.copy}</p>
              </li>
            ))}
          </Stagger>
        </section>

        {/* ── Awards & recognition ── */}
        <section className="ab-band" aria-labelledby="ab-p-awards">
          <div className="ab-wrap ab-section">
            <Reveal once className="ab-head ab-head--left">
              <p className="ab-eyebrow ab-eyebrow--dark">{awards.eyebrow}</p>
              <h2 id="ab-p-awards" className="sx-title ab-h2">
                {awards.title}
              </h2>
              <p className="ab-lead ab-lead--left">{awards.sub}</p>
            </Reveal>
            <AwardsGallery items={awards.items} categories={awardCategories} />
          </div>
        </section>

        {/* ── The core team ── */}
        <section className="ab-section ab-wrap" aria-labelledby="ab-p-team">
          <Reveal once className="ab-head ab-head--left">
            <p className="ab-eyebrow ab-eyebrow--dark">{team.eyebrow}</p>
            <h2 id="ab-p-team" className="sx-title ab-h2">
              {team.title}
            </h2>
          </Reveal>
          <Stagger as="ul" className="ab-team ab-team--profile" gap={0.08}>
            {team.members.map((m) => (
              <li key={m.name} className="ab-member">
                <div className="ab-member__img">
                  <Photo
                    src={m.image}
                    alt={m.name}
                    focus={m.focus}
                    sizes="(min-width: 1000px) 25vw, 50vw"
                    mark={<span className="ab-ph__word">{initials(m.name)}</span>}
                  />
                </div>
                <h3 className="ab-h3">{m.name}</h3>
                <p className="ab-member__role">{m.role}</p>
                <p className="ab-copy">{m.bio}</p>
                <ul className="ab-member__tags">
                  {m.tags.map((t) => (
                    <li key={t}>{t}</li>
                  ))}
                </ul>
              </li>
            ))}
          </Stagger>
        </section>

        {/* ── Closing ── */}
        <section className="ab-close" aria-label="In closing">
          <Reveal once className="ab-wrap ab-close__body">
            <p className="sx-title ab-close__text ab-close__text--wide">{closing}</p>
            <div className="ab-close__ctas">
              <Link href="/" className="sx-btn sx-btn-primary sx-btn-lg">
                &larr; Back to home
              </Link>
              <Link href="/contact" className="sx-btn sx-btn-ghost sx-btn-lg">
                Get in touch
              </Link>
            </div>
          </Reveal>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
