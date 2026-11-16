"use client";

import { useEffect, useState } from "react";
import { occasionLines, taglines } from "../../hub-content";

const EVERY_MS = 3800;

/**
 * The rotating tagline on the Gifting page.
 *
 * Shows the first line on the server (so the page is complete with no JavaScript), then in the
 * browser: puts the occasion's line first when the link says `?occasion=...`, and cycles every few
 * seconds with a fade. With reduced motion on it never cycles: one line, still.
 */
export function RotatingTagline() {
  const [lines, setLines] = useState<string[]>(taglines);
  const [i, setI] = useState(0);

  useEffect(() => {
    const occasion = new URLSearchParams(window.location.search).get("occasion")?.toLowerCase();
    const lead = occasion ? occasionLines[occasion] : undefined;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the query string only exists in the browser
    if (lead) setLines([lead, ...taglines]);
  }, []);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = window.setInterval(() => setI((n) => (n + 1) % lines.length), EVERY_MS);
    return () => window.clearInterval(id);
  }, [lines]);

  return (
    <p className="gh-tagline" aria-live="off">
      {/* `key` restarts the fade for each new line. */}
      <span key={lines[i % lines.length]} className="gh-tagline__line">
        {lines[i % lines.length]}
      </span>
    </p>
  );
}
