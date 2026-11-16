"use client";

import { useEffect, useState } from "react";
import { X } from "lucide-react";
import { eventRibbon } from "../gifting-content";

/**
 * ─────────────────────────────────────────────────────────────
 *  SECTION 0 — EVENT ENTRY RIBBON
 * ─────────────────────────────────────────────────────────────
 *  Shown ONLY when the visitor arrived through a campaign — the
 *  blueprint's first condition. Someone who reaches this page from a
 *  search result is not at the event and should not be told that
 *  pre-bookings opened there.
 *
 *  WHAT THIS DELIBERATELY IS NOT: a countdown, a "only 40 slots left"
 *  bar, or a sticky strip that follows the scroll. The blueprint bans
 *  artificial countdowns and unapproved scarcity outright, and says
 *  the ribbon must be compact, dismissible, and not sticky after
 *  dismissal. Dismissal is remembered for the session, so the ribbon
 *  does not come back on the next scroll-triggered re-render.
 * ─────────────────────────────────────────────────────────────
 */

const DISMISS_KEY = "dihat.gifting.ribbon";

/** Any one of these in the URL means the visit came through a campaign. */
const CAMPAIGN_KEYS = ["utm_source", "utm_campaign", "event", "qr", "ref"];

export function EventRibbon() {
  /**
   * Starts hidden and is only ever revealed by the effect below.
   *
   * The alternative — render it and hide it if there is no campaign —
   * flashes the ribbon on every cold load for visitors who should
   * never see it, because the server has no access to the query
   * string this component cares about.
   */
  const [show, setShow] = useState(false);

  useEffect(() => {
    try {
      if (sessionStorage.getItem(DISMISS_KEY) === "1") return;
    } catch {
      /* Storage blocked — show the ribbon; it is still dismissible. */
    }

    const params = new URLSearchParams(window.location.search);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser-only query string; read once on mount
    if (CAMPAIGN_KEYS.some((k) => params.get(k))) setShow(true);
  }, []);

  if (!show) return null;

  const dismiss = () => {
    setShow(false);
    try {
      sessionStorage.setItem(DISMISS_KEY, "1");
    } catch {
      /* Not remembering the dismissal is a small annoyance, not a bug
         worth breaking the page over. */
    }
  };

  return (
    <div className="dg-ribbon" role="region" aria-label="Campaign announcement">
      <p>{eventRibbon.copy}</p>
      <button type="button" onClick={dismiss} aria-label={eventRibbon.dismissLabel}>
        <X size={16} strokeWidth={1.6} aria-hidden />
      </button>
    </div>
  );
}
