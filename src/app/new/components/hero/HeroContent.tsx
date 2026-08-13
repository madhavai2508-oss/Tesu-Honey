/**
 * Hero ka text block — baayein, aur vertical center se NEECHE.
 *
 * Reference mein ye jaan-bujh ke center mein nahi hai: headline ka
 * upar wala kinara lagbhag 44% pe hai aur CTA ka neeche wala kinara
 * ~82% pe. Isliye parent `justify-end` karta hai aur yahan neeche
 * padding se block upar uthaya jaata hai — bilkul beech mein rakhne
 * se upar wali khaali jagah kam ho jaati, jo is composition ki jaan hai.
 *
 * Chaar cheezein, isi kram mein:
 *   headline (do line) → chhoti divider → brand statement → CTA
 */
export function HeroContent() {
  return (
    <div className="px-[clamp(24px,6.5vw,94px)] pb-[clamp(60px,17vh,180px)]">
      {/* ---- Headline ----
          fontFamily YAHIN set karna zaroori hai: site ka
          `globals.css` h1 ko seedha Poppins deta hai, aur wo specific
          rule parent se inherit hui value ko haraa deta hai. */}
      <h1
        className="lowercase"
        style={{
          fontFamily: "var(--dn-font-display)",
          fontSize: "clamp(44px, 5.4vw, 82px)",
          fontWeight: 500,
          lineHeight: 1.1,
          letterSpacing: "-0.012em",
          color: "var(--dn-hero-ink)",
        }}
      >
        pure honey.
        <br />
        pure{" "}
        {/* Sirf "india." italic aur olive — asli italic, CSS skew nahi */}
        <em
          style={{
            fontStyle: "italic",
            fontWeight: 500,
            color: "var(--dn-olive-soft)",
          }}
        >
          india.
        </em>
      </h1>

      {/* ---- Divider — chhoti, patli, olive ---- */}
      <span
        aria-hidden
        className="mt-[clamp(18px,2.1vw,30px)] block"
        style={{ width: 38, height: 1, background: "var(--dn-olive-soft)" }}
      />

      {/* ---- Brand statement — sans, uppercase, letterspaced ---- */}
      <p
        className="mt-[clamp(14px,1.5vw,21px)] uppercase"
        style={{
          fontFamily: "var(--dn-font-body)",
          fontSize: "clamp(11px, 0.86vw, 13px)",
          letterSpacing: "0.2em",
          color: "var(--dn-hero-ink)",
        }}
      >
        Rooted in rural india
      </p>

      {/* ---- CTA — gehra olive, lagbhag chaukor ---- */}
      <a
        href="/new#honeys"
        className="group mt-[clamp(26px,3vw,42px)] inline-flex items-center gap-[10px] lowercase transition-colors duration-200"
        style={{
          fontFamily: "var(--dn-font-display)",
          fontSize: "clamp(13px, 1vw, 16px)",
          background: "var(--dn-olive)",
          color: "var(--dn-bg)",
          borderRadius: 2,
          padding: "clamp(11px,1.1vw,15px) clamp(20px,1.9vw,28px)",
        }}
      >
        explore our honeys
        <span
          aria-hidden
          className="transition-transform duration-200 ease-out group-hover:translate-x-[3px]"
        >
          →
        </span>
      </a>
    </div>
  );
}
