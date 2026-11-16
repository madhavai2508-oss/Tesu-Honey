import { ArrowCircle } from "../ArrowCircle";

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
    /* HeroMediaFrame measures the text inside this block to find the
       right-most edge of the headline. */
    <div data-hero-copy className="px-[clamp(24px,6.5vw,94px)] pb-[clamp(60px,17vh,180px)]">
      {/* ---- Headline ----
          fontFamily has to be set right here: the site's `globals.css`
          gives h1 Poppins outright, and that specific rule beats a value
          inherited from the parent.

          The sizes are read from tokens in `theme.css` so that a media
          query can change them — an inline style cannot be overridden by
          a stylesheet, but the variable inside it can. That is how the
          portrait-tablet layout enlarges this block.

          ONE WRITTEN BREAK, AND THE REST LEFT TO THE BROWSER

          The payoff always starts its own line — that break is written,
          because it is the shape of the headline:

              India is the world's #2 honey exporter.
              Dihat brings it home.

          The sentence above it is not broken by hand. It sets as one
          line where there is room and wraps by itself where there is
          not, which reads better than the same forced break on every
          screen.

          `--dn-hero-h1-measure` caps how wide that column may get. On
          the wide layout it keeps the headline out from under the
          artwork; on a phone or tablet, where the artwork sits above
          rather than beside, the cap is lifted to the full width. */}
      <h1

        style={{
          fontFamily: "var(--dn-font-display)",
          fontSize: "var(--dn-hero-h1)",
          fontWeight: 600,
          lineHeight: 1.1,
          letterSpacing: "-0.012em",
          color: "var(--dn-hero-ink)",
          maxWidth: "var(--dn-hero-h1-measure)",
        }}
      >
        {/* The explicit space is load-bearing. JSX drops the whitespace
            around an element on its own line, so with the <br> below
            hidden the two halves fused into "world’s#2 honey". */}
        India is the world&rsquo;s{" "}
        {/* A break that only exists on the wide layout.
            There the headline is narrow enough to need two lines for the
            first sentence, and left to itself the browser broke it after
            "honey" — stranding "exporter." alone on a line of its own.
            Breaking after "world's" is where the sentence actually
            pauses, and it is what the headline has always done.
            `display: none` on a <br> removes the break outright, so on a
            tablet or phone the sentence closes back up into one line. */}
        <br className="dn-hero-h1-break" />
        #2 honey exporter.
        <br />
        Dihat{" "}
        {/* Sirf payoff italic aur olive — asli italic, CSS skew nahi.
            Pehle ye "India." pe tha; wahi kaam, wahi rang, bas ab
            vaakya ke aakhir mein. */}
        <em
          style={{
            fontStyle: "italic",
            fontWeight: 600,
            color: "var(--dn-olive-soft)",
          }}
        >
          brings it home.
        </em>
      </h1>

      {/* ---- Divider — chhoti, patli, olive ----
          NOTE: yahan spacing inline `marginTop` se hai, Tailwind ke
          `mt-[clamp(...)]` se nahi. Arbitrary Tailwind values naye
          likhne pe JIT ko dobara scan karna padta hai; dev server ke
          stale build ke saath wo class generate hi nahi hui thi aur
          spacing chup-chaap 0 ho gayi thi. Inline style hamesha
          lagti hai, aur is file mein baaki sab kuch waise bhi inline
          hai. */}
      <span
        aria-hidden
        className="block"
        style={{
          marginTop: "var(--dn-hero-divider-gap)",
          width: 38,
          height: 1,
          background: "var(--dn-olive-soft)",
        }}
      />

      {/* ---- Statement and CTA ----
          They are wrapped together so the wide-but-upright layout can set
          them side by side: the statement stays left, the button moves
          out to the right into the empty half. Everywhere else the
          wrapper is an ordinary block and they simply stack, exactly as
          before. */}
      <div className="dn-hero-foot">
      <p
        className="uppercase"
        style={{
          marginTop: "var(--dn-hero-statement-gap)",
          fontFamily: "var(--dn-font-body)",
          fontSize: "var(--dn-hero-statement)",
          letterSpacing: "0.2em",
          color: "var(--dn-hero-ink)",
        }}
      >
        Rooted in rural India
      </p>

      {/* ---- CTA — gehra olive, lagbhag chaukor ---- */}
      <a
        href="#our-honeys"
        className="group inline-flex items-center gap-[10px] transition-colors duration-200"
        style={{
          marginTop: "var(--dn-hero-cta-gap)",
          fontFamily: "var(--dn-font-display)",
          fontSize: "var(--dn-hero-cta)",
          fontWeight: 600,
          background: "var(--dn-olive)",
          color: "var(--dn-bg)",
          borderRadius: 2,
          padding: "var(--dn-hero-cta-pad-y) var(--dn-hero-cta-pad-x)",
        }}
      >
        Explore our honeys
        <ArrowCircle onDark />
      </a>
      </div>
    </div>
  );
}
