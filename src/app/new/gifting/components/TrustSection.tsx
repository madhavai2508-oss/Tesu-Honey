import Image from "next/image";
import { trustAuthority, type Photo } from "../gifting-content";
import { AssetPlaceholder, ReviewFlag, SHOW_REVIEW_MARKERS, SectionHead } from "./ui";

/**
 * ─────────────────────────────────────────────────────────────
 *  CHAPTER 06 — TRUST AND AUTHORITY (belief beat 6)
 * ─────────────────────────────────────────────────────────────
 *  Apiary → Harvest → Processing → Packing → Gifting, told as a chain of
 *  photographs, then the founder in the field.
 *
 *  Every slot now has a picture: A11–A14 and the founder (A15) from
 *  `Revamp docs`, and the Diwali Single Gift as the last link. The
 *  blueprint rules out stock, generated or illustrated stand-ins for
 *  apiary, processing and founder evidence, so if a photograph is ever
 *  removed its slot shows a labelled placeholder in development and nothing
 *  in production — the chain falls back to words, the quote stands alone.
 *
 *  The engraved hive is dihat.in's footer artwork: a decorative
 *  illustration of the brand world, never presented as a photograph of
 *  Dihat's apiary.
 * ─────────────────────────────────────────────────────────────
 */

function Slot({ photo, ratio, sizes }: { photo: Photo; ratio: string; sizes: string }) {
  if (!photo.src) return <AssetPlaceholder photo={photo} ratio={ratio} />;
  return (
    <div className="dg-photo" style={{ aspectRatio: ratio }}>
      <Image src={photo.src} alt={photo.alt} fill sizes={sizes} className={photo.fit === "cover" ? "dg-cover" : "dg-contain"} />
      <ReviewFlag>{photo.review}</ReviewFlag>
    </div>
  );
}

export function TrustSection() {
  const { chain, founder } = trustAuthority;
  /* A link gets a picture box when there is something to put in it: a
     real photograph, or a development placeholder. */
  const pictured = (p: Photo) => Boolean(p.src) || SHOW_REVIEW_MARKERS;
  const rail = chain.every((link) => pictured(link.photo));

  return (
    <section className="dg-section dg-trustch" aria-labelledby="dg-trust">
      <div className="dg-wrap">
        <div className="dg-trustch__top">
          <SectionHead
            id="dg-trust"
            className="dg-trustch__head"
            chapter={trustAuthority.chapter}
            eyebrow={trustAuthority.eyebrow}
            headline={trustAuthority.headline}
          />
          <Image
            className="dg-trustch__hive"
            src="/images/art/footer-hive.webp"
            alt=""
            width={1100}
            height={706}
            sizes="(min-width: 900px) 30vw, 70vw"
            data-reveal=""
          />
        </div>

        {/* A photo rail only when every link has a picture box; otherwise the
            chain is one line of words, never a rail with gaps in it. */}
        <ol
          className={rail ? "dg-chain" : "dg-chain dg-chain--text"}
          aria-label="From apiary to gifting"
          /* A keyboard can scroll the rail on a phone. */
          tabIndex={rail ? 0 : undefined}
          /* The rail fades in as one piece: links still off to the side
             would otherwise wait for a swipe before appearing. */
          data-reveal={rail ? "" : undefined}
        >
          {chain.map((link, i) => (
            <li
              key={link.label}
              className="dg-chain__link"
              data-reveal={rail ? undefined : ""}
              style={{ "--i": i } as React.CSSProperties}
            >
              {rail ? <Slot photo={link.photo} ratio="1 / 1" sizes="(min-width: 900px) 18vw, 44vw" /> : null}
              <span className="dg-chain__label">
                <span className="dg-chain__n" aria-hidden="true">
                  {String(i + 1).padStart(2, "0")}
                </span>
                {link.label}
              </span>
            </li>
          ))}
        </ol>

        <figure className={`dg-founder${pictured(founder.photo) ? "" : " dg-founder--quote"}`} data-reveal="">
          {pictured(founder.photo) ? (
            <div className="dg-founder__portrait">
              <Slot photo={founder.photo} ratio="4 / 5" sizes="(min-width: 900px) 20vw, 42vw" />
            </div>
          ) : null}
          <blockquote className="dg-quote">“{founder.quote}”</blockquote>
          <figcaption className="dg-eyebrow">{founder.name}</figcaption>
        </figure>
      </div>
    </section>
  );
}
