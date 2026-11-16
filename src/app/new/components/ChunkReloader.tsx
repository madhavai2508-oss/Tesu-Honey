"use client";

import { useEffect } from "react";

/**
 * ─────────────────────────────────────────────────────────────
 *  RECOVERS A PAGE WHOSE SCRIPTS NEVER ARRIVED
 * ─────────────────────────────────────────────────────────────
 *  The failure this exists for looks like "the site isn't responding":
 *  the page is drawn and reads perfectly, but nothing responds — the
 *  buttons do nothing, the cart never changes. It happens when one of
 *  the JavaScript chunks fails to load, so the server-rendered HTML is
 *  never hydrated and every control on it is inert.
 *
 *  There are two ordinary ways to get there, and neither leaves a trace
 *  the visitor can act on:
 *
 *    A STALE TAB AFTER A DEPLOY. Chunk filenames carry a build hash, so
 *    a tab opened before a deploy asks for files that no longer exist.
 *    A shop that deploys often is a shop where this happens often.
 *
 *    A DROPPED REQUEST. A flaky connection, a captive portal, an
 *    over-eager blocker — one file out of sixteen fails and the page is
 *    dead.
 *
 *  A reload fixes both, because it fetches the current HTML with the
 *  current filenames. So that is what this does.
 *
 *  ONLY ONCE, AND ONLY EVER ONCE.
 *
 *  If the chunk is missing for a reason a reload cannot fix, reloading
 *  on failure is an infinite loop — the worst possible outcome, and
 *  worse than the dead page it was meant to rescue. `sessionStorage`
 *  records the attempt, so a second failure is left alone and the
 *  visitor keeps a broken page rather than a spinning one. The flag is
 *  per-tab and dies with it, so a genuine failure days later still gets
 *  its one retry.
 * ─────────────────────────────────────────────────────────────
 */

const TRIED_KEY = "dihat.chunk-reload";

/** Reads like a script that failed to load, not like an app bug. */
function isChunkFailure(message: string): boolean {
  return (
    /ChunkLoadError/i.test(message) ||
    /Loading chunk [\w-]+ failed/i.test(message) ||
    /Failed to fetch dynamically imported module/i.test(message) ||
    /error loading dynamically imported module/i.test(message) ||
    /Importing a module script failed/i.test(message)
  );
}

export function ChunkReloader() {
  useEffect(() => {
    const alreadyTried = () => {
      try {
        return sessionStorage.getItem(TRIED_KEY) === "1";
      } catch {
        /* Private mode, or storage blocked. Without somewhere to record
           the attempt there is no way to stop a loop, so do nothing —
           a dead page beats a reloading one. */
        return true;
      }
    };

    const recover = (message: string) => {
      if (!isChunkFailure(message) || alreadyTried()) return;

      try {
        sessionStorage.setItem(TRIED_KEY, "1");
      } catch {
        return;
      }

      window.location.reload();
    };

    const onError = (e: ErrorEvent) => recover(e.message ?? "");

    const onRejection = (e: PromiseRejectionEvent) => {
      const r = e.reason;
      recover(typeof r === "string" ? r : (r?.message ?? ""));
    };

    /* Both, because a failed chunk surfaces as either depending on how
       it was requested — a script tag throws an error event, a dynamic
       import rejects a promise. */
    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);

    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return null;
}
