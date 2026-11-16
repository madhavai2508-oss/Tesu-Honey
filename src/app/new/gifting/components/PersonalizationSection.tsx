import Image from "next/image";
import { personalization } from "../gifting-content";
import { SectionHead } from "./ui";

/**
 * ─────────────────────────────────────────────────────────────
 *  CHAPTER 05 — PERSONALIZATION: ONE ANNOTATED PACK
 * ─────────────────────────────────────────────────────────────
 *  Option cards became one photograph of a real Dihat pack with numbered
 *  markers, a matching numbered list, and the recipient groups as chips.
 *
 *  THE MARKERS ARE PAGE ELEMENTS, NOT PART OF THE PICTURE — readable,
 *  editable without a re-shoot, and hidden from screen readers, which get
 *  the numbered list instead.
 *
 *  The picture is an interim: a provided Duo pack shows only where the
 *  gift tag and the outer wrap sit, so only those two options carry a
 *  marker. The others wait for the "Your Logo" mock-up, and every option
 *  ships only once Dihat confirms it.
 *
 *  Phone: headline, picture, list. Desktop: picture on the left, the rest
 *  beside it — the same source order, placed by grid areas.
 * ─────────────────────────────────────────────────────────────
 */
export function PersonalizationSection() {
  const { image, options } = personalization;

  return (
    <section id="customization" className="dg-section dg-custom" aria-labelledby="dg-custom">
      <div className="dg-wrap dg-custom__grid">
        <SectionHead
          id="dg-custom"
          className="dg-custom__head"
          chapter={personalization.chapter}
          eyebrow={personalization.eyebrow}
          headline={personalization.headline}
        />

        <figure className="dg-custom__figure" data-reveal="">
          <div className="dg-custom__img">
            <Image src={image.src} alt={image.alt} fill sizes="(min-width: 900px) 52vw, 92vw" className="dg-contain" />
          </div>
        </figure>

        <div className="dg-custom__details" data-reveal="">
          <ol className="dg-options">
            {options.map((o) => (
              <li key={o.n}>
                <span className="dg-options__n" aria-hidden="true">
                  {o.n}
                </span>
                <span>{o.label}</span>
              </li>
            ))}
          </ol>

          <ul className="dg-chips" aria-label="Recipient groups">
            {personalization.recipients.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>

          {/* Directly under the options it qualifies, never collapsed into
              fine print: every option is a capability, not a commitment. */}
          <p className="dg-scope">{personalization.scope}</p>
        </div>
      </div>
    </section>
  );
}
