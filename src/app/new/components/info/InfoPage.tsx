import Link from "next/link";
import { Mail, Phone } from "lucide-react";

import { Nav } from "../Nav";
import { SiteFooter } from "../footer/SiteFooter";
import { contact } from "../../footer-content";

/**
 * ─────────────────────────────────────────────────────────────
 *  INFO PAGE — FAQ, shipping, terms, privacy, contact
 * ─────────────────────────────────────────────────────────────
 *  Paanchon help pages ek hi dhaanche se bante hain: nav, ek patli
 *  editorial heading, beech mein content, aur neeche "abhi bhi sawaal
 *  hai?" wali kataar jo seedha support number deti hai. Styles
 *  `info.css` mein hain.
 */

export type InfoSection = {
  id: string;
  heading: string;
  body: React.ReactNode;
};

export function InfoShell({
  eyebrow,
  title,
  intro,
  updated,
  aside,
  children,
}: {
  eyebrow: string;
  title: string;
  intro?: React.ReactNode;
  /** Policy pages ke liye "Last updated" line. */
  updated?: string;
  /** A picture for the right of the heading (blog posts). Stacks under it on a phone. */
  aside?: React.ReactNode;
  children: React.ReactNode;
}) {
  const heading = (
    <>
      <p className="dn-info__eyebrow">{eyebrow}</p>
      <h1 className="dn-info__title">{title}</h1>
      <span className="dn-info__rule" aria-hidden="true" />
      {intro ? <p className="dn-info__intro">{intro}</p> : null}
      {updated ? <p className="dn-info__updated">Last updated: {updated}</p> : null}
    </>
  );

  return (
    <>
      <Nav />
      <main className="dn-info">
        {aside ? (
          <header className="dn-info__head dn-info__head--split">
            <div>{heading}</div>
            <div className="dn-info__aside">{aside}</div>
          </header>
        ) : (
          <header className="dn-info__head">{heading}</header>
        )}

        <div className="dn-info__body">{children}</div>

        <HelpStrip />
      </main>
      <SiteFooter />
    </>
  );
}

/** Policy page: upar chhota sa index, phir numbered sections. */
export function PolicySections({ sections }: { sections: InfoSection[] }) {
  return (
    <>
      <nav className="dn-info__toc" aria-label="On this page">
        <ol>
          {sections.map((s) => (
            <li key={s.id}>
              <a href={`#${s.id}`}>{s.heading}</a>
            </li>
          ))}
        </ol>
      </nav>

      {sections.map((s, i) => (
        <section key={s.id} id={s.id} className="dn-info__section">
          <h2 className="dn-info__h2">
            <span className="dn-info__num">{String(i + 1).padStart(2, "0")}</span>
            {s.heading}
          </h2>
          <div className="dn-info__prose">{s.body}</div>
        </section>
      ))}
    </>
  );
}

function HelpStrip() {
  return (
    <aside className="dn-info__help" aria-label="Customer support">
      <div>
        <p className="dn-info__help-title">Still have a question?</p>
        <p className="dn-info__help-copy">
          We&rsquo;re happy to help. {contact.hours}.
        </p>
      </div>
      <div className="dn-info__help-actions">
        <a className="dn-info__btn" href={contact.tel}>
          <Phone strokeWidth={1.5} aria-hidden="true" />
          {contact.phone}
        </a>
        <Link className="dn-info__btn dn-info__btn--ghost" href="/contact">
          <Mail strokeWidth={1.5} aria-hidden="true" />
          Contact us
        </Link>
      </div>
    </aside>
  );
}
