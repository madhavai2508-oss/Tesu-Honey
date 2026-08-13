import { GiftVisual } from "../illustrations/GiftVisual";
import { GiftBotanical } from "../illustrations/GiftBotanical";
import { giftBanner } from "../landing-content";

/**
 * Website ka aakhri CTA — honey collection ke turant baad.
 *
 * Teen hisse, ek hi horizontal panel mein:
 *    BAAYEIN (~48%)  gift box + do jar + dhakkan
 *    BEECH   (~30%)  eyebrow, heading, underline, description, CTA
 *    DAAYEIN (~22%)  jangli phool + titliyaan
 *
 * Panel ka background page se THODA sa gehra kraft tone hai — usi
 * warm family mein, alag rang nahi. Border patli, radius chhota,
 * koi shadow/gradient nahi: chhapa hua catalogue panel jaisa.
 *
 * Mobile pe teeno stack ho jaate hain (visual → copy → botanical),
 * artwork chhupaya NAHI jaata.
 */
export function GiftBanner() {
  return (
    <section id="gift" style={{ paddingBottom: "clamp(22px, 2.6vw, 30px)" }}>
      <div className="mx-auto" style={{ width: "calc(100% - 8vw)", maxWidth: 1500 }}>
        <div
          className="relative overflow-hidden"
          style={{
            border: "1px solid var(--dn-border)",
            borderRadius: 5,
            background: "#efe4d2",
          }}
        >
          <div className="grid grid-cols-1 items-center gap-4 md:grid-cols-[48%_30%_22%] md:gap-0">
            {/* ---- BAAYEIN: gift set ---- */}
            <div className="px-3 pt-4 md:px-0 md:pb-0 md:pt-0">
              <GiftVisual className="w-full" />
            </div>

            {/* ---- BEECH: copy ----
                Poora vertically center NAHI — thoda upar (reference
                mein bhi text block beech se thoda upar baithta hai). */}
            <div
              className="px-5 pb-2 md:self-start md:pl-2 md:pr-4 md:pt-[clamp(26px,3vw,44px)]"
              style={{ fontFamily: "var(--dn-font-display)" }}
            >
              <p
                className="lowercase"
                style={{ fontSize: "clamp(9.5px, 0.78vw, 11.5px)", color: "var(--dn-ink-muted)" }}
              >
                {giftBanner.eyebrow}
              </p>

              {/* fontFamily YAHAN dobara likhni ZAROORI hai.
                  Poori site ka `globals.css` h1–h3 pe seedha Poppins
                  set karta hai, aur wo specific rule parent se aayi
                  hui inherited value ko haraa deta hai. Bina iske ye
                  heading akeli sans-serif mein chhap rahi thi jabki
                  baaki sab serif tha. */}
              <h2
                className="mt-[6px] lowercase"
                style={{
                  fontFamily: "var(--dn-font-display)",
                  fontSize: "clamp(30px, 3.2vw, 46px)",
                  fontWeight: 400,
                  lineHeight: 1,
                  color: "var(--dn-ink)",
                }}
              >
                {giftBanner.title}
              </h2>

              {/* Chhoti underline — poori site ka dohraya jaane wala motif */}
              <span
                aria-hidden
                className="mt-[7px] block"
                style={{ width: 30, height: 1, background: "var(--dn-border-strong)" }}
              />

              <p
                className="mt-[10px]"
                style={{
                  fontSize: "clamp(10.5px, 0.85vw, 12.5px)",
                  lineHeight: 1.45,
                  color: "var(--dn-ink-muted)",
                  // 30ch pe pehli line "Honestly / made." pe toot rahi
                  // thi; 34ch pe dono lines saaf rehti hain
                  maxWidth: "34ch",
                }}
              >
                {giftBanner.description.map((l) => (
                  <span key={l} className="block">
                    {l}
                  </span>
                ))}
              </p>

              <a
                href={giftBanner.href}
                className="mt-[14px] inline-block lowercase transition-transform duration-200 ease-out hover:-translate-y-px"
                style={{
                  fontSize: "clamp(10.5px, 0.82vw, 12px)",
                  background: "var(--dn-button)",
                  color: "var(--dn-button-text)",
                  borderRadius: 3,
                  padding: "9px 18px",
                }}
              >
                {giftBanner.cta}
              </a>
            </div>

            {/* ---- DAAYEIN: jangli phool ----
                Desktop pe neeche-daayein kone se uthte hain (`self-end`
                + `justify-end`). Mobile pe stack hone ke baad daayein
                rakhne se baayein ek bada khaali band bach jaata tha,
                isliye wahan center kar diya. */}
            <div className="flex justify-center self-end pb-1 md:justify-end md:pb-0 md:pr-2">
              <GiftBotanical className="h-[clamp(110px,13vw,182px)] w-auto" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
