import Image from "next/image";

/**
 * ─────────────────────────────────────────────────────────────
 *  OUR PROMISE — reference screenshot ke hisaab se
 * ─────────────────────────────────────────────────────────────
 *  Layout:
 *    upar/neeche  → do bahut patli framing lines (poori chaudai)
 *    baayein ~35% → eyebrow, chhoti accent line, do-line heading,
 *                   chhota paragraph
 *    daayein ~60% → botanical artwork, NEECHE se anchored
 *
 *  ARTWORK: user ka apna vector asset hai (`P:\Dihat\assets\
 *  bee arrow flower.png`) — bee, dotted flight path, phool aur
 *  daayein wala chhota keeda, sab USI EK image mein hain. Isliye
 *  yahan koi bee/flight-path/flower alag se NAHI banaya gaya.
 *
 *  Asset ka background cream (#faedde) tha aur section ka #f4eade —
 *  farak chhota par flat rang pe dikhta hai, isliye
 *  `scripts/make-transparent-art.mjs` se background hata ke
 *  transparent WebP banayi hai. Ab art seedha page ke background pe
 *  baithti hai.
 *
 *  Text aur artwork kabhi overlap nahi karte: art `w-[60%]` daayein
 *  se hai aur text block `max-w-[32%]` baayein — beech mein khaali
 *  jagah jaan-bujh ke hai.
 */
export function PromiseSection() {
  return (
    <section
      className="relative w-full overflow-hidden"
      style={{
        background: "var(--dn-bg)",
        // Framing lines — bahut halki, container border jaisi nahi
        borderTop: "1px solid color-mix(in srgb, var(--dn-hero-ink) 13%, transparent)",
        borderBottom: "1px solid color-mix(in srgb, var(--dn-hero-ink) 13%, transparent)",
        minHeight: "clamp(400px, 38vw, 620px)",
      }}
    >
      {/* ---- Botanical artwork — neeche-daayein, bottom anchored ----
          `object-bottom` + `object-contain` se ye hamesha section ke
          neeche wale kinare se "ugti" hui lagti hai, chahe section ki
          height kuch bhi ho. */}
      <div className="dn-promise-art pointer-events-none absolute bottom-0 right-0">
        <Image
          src="/images/art/bee-flight-flowers.webp"
          alt=""
          aria-hidden
          fill
          sizes="(min-width: 768px) 60vw, 62vw"
          className="object-contain object-bottom"
          priority={false}
        />
      </div>

      {/* ---- Text ---- */}
      {/* max-width aur bottom padding `theme.css` ke `.dn-promise-text`
          mein hain — mobile pe dono badalte hain (dekho wahan comment). */}
      <div
        className="dn-promise-text relative"
        style={{
          paddingLeft: "clamp(24px, 6.5vw, 94px)",
          paddingRight: "clamp(24px, 4vw, 60px)",
          paddingTop: "clamp(42px, 7.5vw, 108px)",
        }}
      >
        {/* Eyebrow — chhota label, heading nahi */}
        <p
          className="uppercase"
          style={{
            fontFamily: "var(--dn-font-body)",
            fontSize: "var(--dn-fs-xs)",
            fontWeight: 600,
            letterSpacing: "0.18em",
            color: "var(--dn-hero-ink)",
          }}
        >
          Our Promise
        </p>

        {/* Chhoti accent line — label ke theek neeche, left aligned */}
        <span
          aria-hidden
          className="block"
          style={{
            marginTop: "clamp(8px, 0.9vw, 12px)",
            width: 26,
            height: 1,
            background: "var(--dn-olive-soft)",
          }}
        />

        {/* Heading — do line. fontFamily yahin set ki hai kyunki site ka
            globals.css h2 ko seedha Poppins deta hai aur wo specific
            rule inherit ko haraa deta hai. */}
        <h2
        
          style={{
            marginTop: "clamp(26px, 3.4vw, 50px)",
            fontFamily: "var(--dn-font-display)",
            // Reference mein heading viewport ki ~24% chaudai leti hai;
            // 3.1vw pe ye sirf ~20.6% thi, isliye thodi badi ki
            fontSize: "clamp(32px, 3.7vw, 56px)",
            fontWeight: 500,
            lineHeight: 1.22,
            letterSpacing: "-0.005em",
            color: "var(--dn-hero-ink)",
          }}
        >
          honest by nature.
          <br />
          made with care.
        </h2>

        {/* Paragraph — teen line, reference jaisa wrap */}
        <p
          style={{
            marginTop: "clamp(18px, 2.2vw, 32px)",
            fontFamily: "var(--dn-font-display)",
            fontSize: "clamp(17px, 1.02vw, 20px)",
            lineHeight: 1.72,
            color: "var(--dn-hero-ink)",
            maxWidth: "34ch",
          }}
        >
          {/* Line breaks JAAN-BUJH KE explicit hain.
              Sirf width pe chhod dene se lines reference se alag jagah
              toot rahi thi ("...respect" / "...should" / "be.") aur
              teesri line pe akela "be." reh jaata tha. Reference ke
              breaks yahi hain: "beekeepers," ke baad aur "honey" ke baad.
              `sm:` se neeche breaks band ho jaate hain, taaki chhoti
              screen pe text apne aap sahi wrap ho. */}
          We work closely with beekeepers,
          <br className="hidden sm:inline" /> respect nature and craft honey
          <br className="hidden sm:inline" /> the way it should be.
        </p>
      </div>
    </section>
  );
}
