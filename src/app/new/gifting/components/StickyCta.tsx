"use client";

import { useEffect, useState } from "react";
import { hero } from "../gifting-content";
import { useGiftingForm } from "./form/FormProvider";
import { PlanButton } from "./PlanButton";

/**
 * ─────────────────────────────────────────────────────────────
 *  STICKY BOTTOM CTA — mobile only
 * ─────────────────────────────────────────────────────────────
 *  Three rules from the blueprint, all enforced here:
 *
 *    1. It appears only AFTER the hero CTA leaves the viewport.
 *    2. It hides while the requirement form is open.
 *    3. It hides while the final CTA band is visible.
 *
 *  Rule 1 is the one that matters on a 390 × 844 screen. An always-on
 *  bar would sit directly under the hero button for the first screen —
 *  two identical buttons, one pixel-perfect and one covering content.
 *
 *  IntersectionObserver rather than a scroll listener: the question is
 *  "is that element on screen?", which is exactly what it answers,
 *  without running on every scroll frame of a nineteen-section page.
 * ─────────────────────────────────────────────────────────────
 */
export function StickyCta() {
  const { open } = useGiftingForm();
  /* Both start as "on screen" so the bar is hidden on first paint —
     before the observers report, the visitor is looking at the hero. */
  const [heroVisible, setHeroVisible] = useState(true);
  const [finalVisible, setFinalVisible] = useState(false);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;

    const heroCta = document.getElementById("dg-hero-cta");
    const finalBand = document.getElementById("dg-final-cta");

    const observer = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (entry.target === heroCta) setHeroVisible(entry.isIntersecting);
        if (entry.target === finalBand) setFinalVisible(entry.isIntersecting);
      }
    });

    if (heroCta) observer.observe(heroCta);
    if (finalBand) observer.observe(finalBand);
    return () => observer.disconnect();
  }, []);

  const shown = !heroVisible && !finalVisible && !open;

  return (
    <div
      className="dg-sticky"
      data-shown={shown}
      /* Out of the tab order and the accessibility tree while hidden —
         a translated-away button is still a button to a keyboard. */
      aria-hidden={!shown}
      inert={!shown}
    >
      <PlanButton label={hero.cta} source="sticky" />
    </div>
  );
}
