import { HoneyTreeAnimation } from "../HoneyTreeAnimation";
import { HeroMediaFrame } from "./HeroMediaFrame";
import { HeroHeader } from "./HeroHeader";
import { HeroContent } from "./HeroContent";
import { ScrollIndicator } from "./ScrollIndicator";

/**
 * ─────────────────────────────────────────────────────────────
 *  HERO — built to the reference screenshot
 * ─────────────────────────────────────────────────────────────
 *  Layout:
 *    top          → header (logo | nav | account + bag), INSIDE the
 *                   hero rather than as a separate navbar
 *    lower left   → headline, divider, statement, CTA
 *    centre/right → the reserved media area (see the note below)
 *    lower right  → scroll indicator
 *
 *  Vertical rhythm: `justify-between` holds the header at the top and
 *  the content at the bottom, where its own padding brings it to about
 *  82%. Do NOT try to centre the content — the large empty space above
 *  it is part of the composition.
 *
 *  The background is `--dn-bg`, exactly #F4EADE — flat, with no
 *  gradient, texture or grain.
 */
export function Hero() {
  return (
    <section
      /* Touch layouts make this taller than the screen on purpose, so the
         "Explore our honeys" button starts below the fold — see the
         `data-hero-section` block in `theme.css`. */
      data-hero-section
      className="relative flex min-h-screen w-full flex-col justify-between overflow-hidden"
      style={{ background: "var(--dn-bg)" }}
    >
      <HeroHeader />

      <HeroContent />

      {/*
        THE ARTWORK COMES AFTER THE HEADLINE IN THE PAGE SOURCE, ON PURPOSE.

        The honey tree is a 660 KB inline SVG. Written before the headline it
        made every visitor, and Google, download about 675 KB of markup before
        reaching the <h1>: the headline was at byte 674,503 of 779,662, which
        slows the first paint of the main text on a phone and puts the page's
        key words at the very end of what a crawler reads.

        Moving it here changes nothing on screen: the frame is `position:
        absolute` and is measured from the headline and header by selector, not
        by their order. It is decorative (aria-hidden), so nothing for a screen
        reader or the Tab key changes either. Checked by comparing screenshots
        at six screen sizes before and after.
      */}
      {/*
        Reserved hero media area.

        The large empty region through the centre and right was left
        deliberately clear for artwork. The slot itself is completely
        invisible — no background, border, label, icon, outline or
        shadow — and `pointer-events-none` keeps it from intercepting
        clicks meant for anything beneath it.

        To add media, simply place it inside; nothing around the layout
        needs to change.

        The honey tree lives here now. `HeroMediaFrame` measures the four
        edges of the empty quarter — right of the headline, below the
        header, out to the hero's own right and bottom — and the artwork
        is centred within it. Because the artwork's background plate is
        the same #F4EADE as this section, it has no visible boundary.
      */}
      <HeroMediaFrame>
        <HoneyTreeAnimation className="dn-honey-tree" />
      </HeroMediaFrame>

      <ScrollIndicator />
    </section>
  );
}
