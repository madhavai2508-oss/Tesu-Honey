import Image from "next/image";
import { botanicals, experience } from "../gifting-content";
import { SectionHead } from "./ui";

/**
 * ─────────────────────────────────────────────────────────────
 *  CHAPTER 03 — THE GIFTING EXPERIENCE
 * ─────────────────────────────────────────────────────────────
 *  The lean copy's experience statement, told in three pictures:
 *    Thoughtful when it arrives        the wrapped gift
 *    Useful after it opens             the jar beside its tulsi sprig
 *    Memorable because it means        the four plants behind the four
 *    something                         honeys — the land it comes from
 *
 *  Each picture is an interim chosen from the owner's folders; the
 *  wireframe's shot list still asks for real lifestyle photographs.
 *
 *  A phone stacks the moments full-bleed; a tablet puts two side by side
 *  with the third centred; a desktop runs all three in a row. No carousel.
 * ─────────────────────────────────────────────────────────────
 */

const SIZES = "(min-width: 1000px) 30vw, (min-width: 640px) 46vw, 100vw";

export function ExperienceSection() {
  return (
    <section id="gifting-experience" className="dg-section dg-moments" aria-labelledby="dg-experience">
      <div className="dg-wrap">
        <SectionHead
          id="dg-experience"
          chapter={experience.chapter}
          eyebrow={experience.eyebrow}
          headline={experience.headline}
        />

        <ol className="dg-moments__list">
          {experience.items.map((item, i) => (
            <li key={item.n} className="dg-moment" data-reveal="" style={{ "--i": i } as React.CSSProperties}>
              <figure className={`dg-moment__frame dg-moment__frame--${item.kind}`}>
                {item.kind === "pack" ? (
                  <Image src={item.image.src} alt={item.image.alt} fill sizes={SIZES} className="dg-contain" />
                ) : null}

                {item.kind === "ritual" ? (
                  <>
                    <Image src={botanicals[0].src} alt="" fill sizes={SIZES} className="dg-cover" />
                    <Image
                      src={item.image.src}
                      alt={item.image.alt}
                      width={603}
                      height={720}
                      sizes="(min-width: 1000px) 16vw, (min-width: 640px) 24vw, 52vw"
                      className="dg-moment__jar"
                    />
                  </>
                ) : null}

                {item.kind === "botanicals" ? (
                  /* One picture to a screen reader, four to the eye. */
                  <div
                    className="dg-mosaic"
                    role="img"
                    aria-label="Tulsi, acacia, wildflower and barseem clover — the plants behind Dihat’s four honeys"
                  >
                    {botanicals.map((b) => (
                      <div key={b.src} className="dg-mosaic__cell">
                        <Image src={b.src} alt="" fill sizes="(min-width: 1000px) 15vw, (min-width: 640px) 23vw, 50vw" className="dg-cover" />
                      </div>
                    ))}
                  </div>
                ) : null}
              </figure>

              <p className="dg-moment__caption">
                <span className="dg-moment__n" aria-hidden="true">
                  {item.n}
                </span>
                <span>{item.caption}</span>
              </p>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
