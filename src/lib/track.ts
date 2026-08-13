"use client";

/**
 * Product events backend ko bhejta hai — "kitne logon ne dekha / cart mein daala".
 *
 * Privacy: sirf ek random session id jaata hai. Koi naam, email, IP ya cookie
 * ka istemaal nahi. Session id localStorage mein rehti hai taaki ek hi banda
 * do baar dekhne pe do log na gine jaayein.
 *
 * Fail hona chahiye to chup-chaap ho — analytics kabhi shopping ke beech mein
 * nahi aani chahiye.
 */

// Same-origin — dekho next.config.ts ka rewrite
const BASE_URL = "/backend";
/* JAAN-BUJH KE "tesu." — storage ki chaabi hai, dikhne wala naam nahi.
   Badalne pe har wapas aane wala visitor naya banda gina jaayega aur
   analytics ke aankde toot jaayenge. Dekho `cart-store.tsx`. */
const SESSION_KEY = "tesu.session";

function sessionId(): string | null {
  if (typeof window === "undefined") return null;

  try {
    let id = localStorage.getItem(SESSION_KEY);
    if (!id) {
      id = crypto.randomUUID();
      localStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    // Private mode ya storage blocked — tracking chhod do, site chalti rahe
    return null;
  }
}

type TrackInput = {
  eventType: "view" | "add_to_cart" | "remove_from_cart";
  slug?: string;
  bundleKey?: string;
  qty?: number;
};

export function track(input: TrackInput): void {
  const session = sessionId();
  if (!session) return;

  const body = JSON.stringify({ ...input, sessionId: session });

  try {
    /*
       sendBeacon isliye ki page chhodte waqt bhi event pahunch jaaye.
       Normal fetch tab cancel ho jaati hai jab user turant navigate kar de —
       aur "dekha phir chala gaya" wahi to sabse zaroori signal hai.
    */
    if (navigator.sendBeacon) {
      navigator.sendBeacon(`${BASE_URL}/api/track`, new Blob([body], { type: "application/json" }));
      return;
    }

    void fetch(`${BASE_URL}/api/track`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {
      // Analytics fail hone se customer ko kabhi farak nahi padna chahiye
    });
  } catch {
    // ignore
  }
}
