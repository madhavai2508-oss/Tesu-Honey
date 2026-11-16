"use client";

import { SiteHeader } from "../nav/SiteHeader";

/**
 * The hero's header — not a separate navbar.
 *
 * In the reference it sits inside the hero itself: no background box,
 * blur, border, shadow or floating pill. So it is neither sticky nor
 * given a background of its own — it is simply the first thing in the
 * hero's normal flow.
 *
 * The header itself is `nav/SiteHeader`, shared with every other page.
 * The only thing the hero asks for is its wider gutter, which lines the
 * logo up with the headline below it.
 */
export function HeroHeader() {
  return <SiteHeader />;
}
