import Image from "next/image";
import { formatSection, formats, honeyVariants } from "../gifting-content";
import { PlanButton } from "./PlanButton";
import { SectionHead } from "./ui";

/**
 * ─────────────────────────────────────────────────────────────
 *  CHAPTER 04 — GIFT FORMATS
 * ─────────────────────────────────────────────────────────────
 *  The four gift packs in equal cards, in the order they build up —
 *  Tulsi, then Acacia, Multifloral and Barseem added one at a time — so
 *  the formats compare at a glance. Below them, the four honeys as
 *  dihat.in shows them: the approved carton beside its watercolour
 *  botanical.
 *
 *  THE RETAIL LINE IS HELD: no price, discount, quantity or Add to Cart —
 *  one button, and it asks for help choosing.
 * ─────────────────────────────────────────────────────────────
 */

const JAR = { tulsi: [830, 905], acacia: [833, 914], multifloral: [831, 907], barseem: [832, 910] } as const;
const FLOWER = { tulsi: [456, 900], acacia: [540, 900], multifloral: [485, 900], barseem: [475, 900] } as const;

export function FormatsSection() {
  return (
    <section id="gift-formats" className="dg-section dg-formats" aria-labelledby="dg-formats">
      <div className="dg-wrap">
        <SectionHead
          id="dg-formats"
          chapter={formatSection.chapter}
          eyebrow={formatSection.eyebrow}
          headline={formatSection.headline}
        />

        <ul className="dg-packs">
          {formats.map((f, i) => (
            <li key={f.key} className="dg-card dg-pack" data-reveal="" style={{ "--i": i } as React.CSSProperties}>
              <figure className="dg-pack__art">
                <Image src={f.image.src} alt={f.image.alt} fill sizes="(min-width: 900px) 22vw, 45vw" className="dg-contain" />
              </figure>
              <h3 className="dg-card__name">{f.name}</h3>
              <p className="dg-card__meta">{f.bestFor}</p>
            </li>
          ))}
        </ul>

        <ul className="dg-honeys" aria-label="The four Dihat honeys">
          {honeyVariants.map((v, i) => (
            <li key={v.slug} className="dg-card dg-honey" data-reveal="" style={{ "--i": i } as React.CSSProperties}>
              <div className="dg-honey__art">
                <Image
                  className="dg-honey__carton"
                  src={`/images/products/transparent/${v.slug}-400g-bottle.webp`}
                  alt={`${v.name}, 400 g jar`}
                  width={JAR[v.slug][0]}
                  height={JAR[v.slug][1]}
                  sizes="(min-width: 900px) 13vw, 28vw"
                />
                <Image
                  className="dg-honey__flower"
                  src={`/images/art/flowers/${v.slug}.webp`}
                  alt=""
                  width={FLOWER[v.slug][0]}
                  height={FLOWER[v.slug][1]}
                  sizes="(min-width: 900px) 8vw, 17vw"
                />
              </div>
              <h3 className="dg-card__name">{v.name}</h3>
              <p className="dg-card__meta">{v.note}</p>
            </li>
          ))}
        </ul>

        <div className="dg-formats__cta">
          {/* Same form, tagged `format_help` — the routing rules treat this
              visitor as someone asking for guidance. */}
          <PlanButton label={formatSection.cta} source="format_help" variant="ghost" block={false} />
        </div>
      </div>
    </section>
  );
}
