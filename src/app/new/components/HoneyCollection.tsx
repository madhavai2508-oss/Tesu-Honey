import { honeys } from "../honeys";
import { HoneyCard } from "./HoneyCard";
import { ValuesStrip } from "./ValuesStrip";

/**
 * Hero ke turant baad wala poora section:
 *
 *    trust strip
 *    "our honeys" + chhoti underline
 *    chaar product cards
 *    "view all honeys" button
 *
 * Background alag NAHI hai — wahi parchment jo hero ka hai. Poori
 * site ek hi continuous editorial canvas lagni chahiye.
 *
 * Mobile pe cards ek grid ki jagah SCROLL-SNAP carousel ban jaate
 * hain, jisme agla card thoda sa jhaankta hai (~86% + peek) — isse
 * pata chalta hai ki swipe kar sakte ho, aur card ka editorial
 * proportion bhi bachaa rehta hai. Native CSS scroll-snap hai, koi
 * carousel library nahi.
 */
export function HoneyCollection() {
  return (
    <section
      id="honeys"
      style={{ paddingTop: "clamp(28px, 4vw, 56px)", paddingBottom: "clamp(28px, 4vw, 56px)" }}
    >
      <div
        className="mx-auto"
        style={{ width: "calc(100% - 8vw)", maxWidth: 1500 }}
      >
        <ValuesStrip />

        {/* ---- Heading ---- */}
        <h2
          className="mt-[clamp(20px,2.4vw,30px)] lowercase"
          style={{
            fontFamily: "var(--dn-font-display)",
            fontSize: "clamp(26px, 2.5vw, 38px)",
            fontWeight: 400,
            lineHeight: 1,
            color: "var(--dn-ink)",
          }}
        >
          our honeys
        </h2>
        {/* Chhoti decorative underline — poori chaudai NAHI */}
        <span
          aria-hidden
          className="mt-2 block"
          style={{ width: 70, height: 1, background: "var(--dn-border-strong)" }}
        />

        {/* ---- Cards ----
            Desktop/tablet: grid. Mobile: scroll-snap carousel. */}
        <div
          className="dn-cards mt-[clamp(16px,2vw,26px)] grid grid-cols-1 gap-[14px] sm:grid-cols-2 lg:grid-cols-4"
        >
          {honeys.map((h, i) => (
            <div key={h.slug} className="dn-card-slot">
              <HoneyCard honey={h} priority={i === 0} />
            </div>
          ))}
        </div>

        {/* ---- View all ---- */}
        <div className="mt-[clamp(18px,2.2vw,26px)] flex justify-center">
          <a
            href="/new#honeys"
            className="dn-viewall lowercase"
            style={{
              fontFamily: "var(--dn-font-display)",
              fontSize: "clamp(11px, 0.85vw, 13px)",
              color: "var(--dn-ink)",
              border: "1px solid var(--dn-border-strong)",
              borderRadius: 4,
              padding: "7px 20px",
              background: "transparent",
              transition: "background-color 200ms ease, color 200ms ease",
            }}
          >
            view all honeys
          </a>
        </div>
      </div>
    </section>
  );
}
