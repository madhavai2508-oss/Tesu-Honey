"use client";

import { useLayoutEffect, useRef } from "react";

/**
 * ─────────────────────────────────────────────────────────────
 *  HERO MEDIA FRAME
 * ─────────────────────────────────────────────────────────────
 *  Holds the hero artwork in whichever empty space the layout leaves.
 *
 *  THE HERO HAS THREE STATES, AND TWO SEPARATE SWITCHES
 *
 *  The nav and the artwork do not change at the same moment, which gives
 *  a middle state where the links are still a row but the picture has
 *  already moved:
 *
 *    1. WIDER THAN 1:1        row of links · artwork beside the headline
 *    2. 1:1 OR TALLER, ≥768px row of links · artwork ABOVE the headline
 *    3. 1:1 OR TALLER, <768px hamburger    · artwork above the headline
 *
 *  State 2 is the portrait tablet and the squarish desktop window. A row
 *  of links still fits across the top there, but the column beside the
 *  headline has narrowed to a slot too tall and thin for a 3:2 drawing —
 *  so only the artwork moves.
 *
 *  BESIDE THE HEADLINE (state 1)
 *
 *    left   the right-most edge of the headline, plus 1% of the hero
 *    top    the bottom of the header, plus 10px
 *    right  the right edge of the hero
 *    bottom the bottom edge of the hero
 *
 *  ABOVE THE HEADLINE (states 2 and 3)
 *
 *    left   the left edge of the hero
 *    top    the bottom of the header, plus 10px
 *    right  the right edge of the hero
 *    bottom 10px above where the headline starts
 *
 *  Either way the artwork is centred inside the box, so it sits in the
 *  middle of the gap rather than against one side of it.
 *
 *  WHY THIS IS MEASURED AND NOT WRITTEN IN CSS
 *
 *  Three of those edges are not knowable in CSS.
 *
 *  The header has no fixed height — it is `clamp(22px, 3.4vw, 42px)` of
 *  padding plus a logo of `clamp(38px, 3.6vw, 52px)`, so it grows from
 *  64px on a tablet to 94px on a desktop.
 *
 *  The headline is worse: its box is the full content width, but its
 *  INK ends wherever "Pure honey." happens to end, which depends on
 *  Cormorant's metrics at `clamp(44px, 5.4vw, 82px)`. No CSS length can
 *  express that, and hard-coding a guess would drift the moment the
 *  copy or the font changed.
 *
 *  And where the headline BEGINS moves with all of the above.
 *
 *  So they are read from the rendered page instead, and written out as
 *  CSS custom properties — the browser still does the layout, and React
 *  takes no part in a resize or a rotation.
 * ─────────────────────────────────────────────────────────────
 */

/** Clear space after the text, as a share of the hero's width. */
const GAP_RATIO = 0.01;

/** Clear space under the header, in pixels. */
const HEADER_GAP = 10;

/** Clear space above the headline when the artwork sits over it. */
const COPY_GAP = 10;

/**
 * Where the artwork goes — and note this is NOT the nav's rule.
 *
 * Beside the headline only on a real desktop. Everywhere else the artwork
 * sits ABOVE the copy, full width.
 *
 * Orientation alone used to decide it, and that sent every landscape
 * tablet down the side-by-side path. The column it left for the picture
 * was tall and narrow — 531 x 1038 on a 1328-wide iPad — and a 3:2
 * drawing cannot fill a slot that shape, so the tree came out small with
 * several hundred pixels of empty paper above it. A tablet's copy is
 * centred too (see `theme.css`), and centred copy has no empty half
 * beside it to put a picture in.
 *
 * The ratio clause is what keeps real desktops out of the stacked
 * layout. Width alone was not enough: a 1280 x 800 laptop is under 1367
 * and got stacked as well, which left the artwork a band a quarter of
 * the screen tall. A laptop is 16:10 or wider and a tablet on its side
 * is 4:3, so the shape separates them cleanly, and the width clause only
 * has to catch the very largest tablets.
 *
 * 1354 is deliberately the same number the centred-copy rule stops at in
 * `theme.css`. If the two ever disagree, one width gets a stacked
 * artwork above ranged-left copy, which belongs to neither layout.
 */
const BESIDE_COPY =
  "(orientation: landscape) and ((min-aspect-ratio: 3 / 2) or (min-width: 1354px))";

export function HeroMediaFrame({ children }: { children: React.ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const el = frame.current;
    if (!el) return;

    const section = el.closest("section");
    if (!section) return;

    const header = section.querySelector<HTMLElement>("[data-hero-header]");
    const copy = section.querySelector<HTMLElement>("[data-hero-copy]");

    /**
     * The right-most point of the visible ink.
     *
     * This has to walk the tree rather than measure the container, and it
     * cannot simply Range the whole block either. A Range over a block
     * element reports that element's own border box, and `h1` and `p`
     * stretch the full content column — about 1813px on a 1907px screen.
     * Measuring that way put the frame's left edge almost at the right
     * edge of the hero and squeezed the artwork into a 50px strip.
     *
     * So: text nodes are measured as text, and only inline-level boxes
     * (the CTA, which is `inline-flex`, and the arrow inside it) are
     * measured as boxes. Full-width block boxes are skipped, because
     * their width says nothing about where the writing stops.
     */
    const inkRight = (node: HTMLElement) => {
      const range = document.createRange();
      const walker = document.createTreeWalker(
        node,
        NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT,
      );

      let max = 0;

      for (let current = walker.nextNode(); current; current = walker.nextNode()) {
        if (current.nodeType === Node.TEXT_NODE) {
          if (!current.textContent?.trim()) continue;
          range.selectNodeContents(current);
          for (const rect of Array.from(range.getClientRects())) {
            max = Math.max(max, rect.right);
          }
          continue;
        }

        const element = current as HTMLElement;
        const display = window.getComputedStyle(element).display;
        if (display.startsWith("inline") || element instanceof SVGElement) {
          max = Math.max(max, element.getBoundingClientRect().right);
        }
      }

      return max;
    };

    const beside = window.matchMedia(BESIDE_COPY);

    const measure = () => {
      const box = section.getBoundingClientRect();

      /* The top edge is the same in both layouts: just under the header.

         The header is a fixed bar now, and the hero starts below a spacer of the same height.
         So the edge is the bar's height, NOT its on-screen position minus the hero's: that
         difference moves with scrolling, and a measurement taken while the page was scrolled
         (opening /#our-honeys, a refresh half way down, a font arriving late) pushed the
         drawing down and squeezed it into a small patch at the bottom. */
      const top = header ? header.offsetHeight + HEADER_GAP : HEADER_GAP;

      /* Beside the headline, or above it. */
      const left = beside.matches && copy ? inkRight(copy) - box.left + box.width * GAP_RATIO : 0;

      /* Sitting above the headline means stopping short of it. Measured from
         the bottom of the hero, because that is what CSS `bottom` wants. */
      const bottom =
        beside.matches || !copy
          ? 0
          : box.bottom - copy.getBoundingClientRect().top + COPY_GAP;

      el.style.setProperty("--hero-media-left", `${Math.round(left)}px`);
      el.style.setProperty("--hero-media-top", `${Math.round(top)}px`);
      el.style.setProperty("--hero-media-bottom", `${Math.round(Math.max(0, bottom))}px`);
    };

    measure();

    /* Rotating a device can flip which layout applies without the hero's
       size changing at all, so the query is watched as well. */
    beside.addEventListener("change", measure);

    /* Re-measure whenever anything that feeds the sum changes: the hero
       resizes, the copy reflows, or the web fonts arrive and the
       headline settles at its real width. */
    const observer = new ResizeObserver(measure);
    observer.observe(section);
    if (copy) observer.observe(copy);
    if (header) observer.observe(header);

    /* The drawing is invisible until it has been placed. The page is now sent
       with the headline first and the drawing after it, so the browser can paint
       before this script runs; a drawing visible at its stand-in spot would then
       jump to the measured one (a layout shift of 0.5 in Lighthouse). It is shown
       once the fonts have settled and the final measurement is written, or after
       1.5 s whatever happens, so a slow font can never keep it hidden. */
    const reveal = () => {
      el.style.visibility = "visible";
    };
    document.fonts?.ready
      .then(() => {
        measure();
        reveal();
      })
      .catch(reveal);
    const fallback = window.setTimeout(reveal, 1500);

    return () => {
      window.clearTimeout(fallback);
      observer.disconnect();
      beside.removeEventListener("change", measure);
    };
  }, []);

  return (
    <>
      <div
        ref={frame}
        data-hero-media-slot
        aria-hidden
        /* The fallback values are what the server renders and what a
           browser without JavaScript keeps: close to the measured result
           on a desktop, so nothing lurches when the real numbers land. */
        style={{
          left: "var(--hero-media-left, 46%)",
          top: "var(--hero-media-top, 104px)",
          bottom: "var(--hero-media-bottom, 0px)",
          visibility: "hidden", // shown by the effect above once placed
        }}
        /* Always rendered now. On a portrait phone it is the band above the
           headline; everywhere else it is the column beside it. */
        className="pointer-events-none absolute right-0 block"
      >
        {children}
      </div>
      {/* Without JavaScript nothing would ever show it: let it be seen at the stand-in spot */}
      <noscript>
        <style>{"[data-hero-media-slot]{visibility:visible!important}"}</style>
      </noscript>
    </>
  );
}
