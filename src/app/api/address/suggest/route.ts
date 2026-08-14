import { NextResponse } from "next/server";

/**
 * ─────────────────────────────────────────────────────────────
 *  ADDRESS AUTOSUGGEST — do source, ek hi jawab
 * ─────────────────────────────────────────────────────────────
 *  1. MAPPLS (MapmyIndia) — agar chaabi lagi ho. Bharat ke liye hi
 *     bana hai; ghar, society, apartment sab uske paas hain.
 *
 *  2. PHOTON (OpenStreetMap) — chaabi na ho tab. Muft hai, account
 *     nahi chahiye, isliye kuch na hone se behtar hai.
 *
 *     Par iski hadd samajh lo: OSM mein Bharat ke rihaayshi complex
 *     bahut kam hain. "Shree Shyam Regency" dhoondne pe wo asli
 *     building nahi, aas-paas ki dukaanein deta hai. Yaani sujhaav
 *     aate to hain, par aksar galat. Isliye ye ek PADAAV hai, manzil
 *     nahi — Mappls ki chaabi lagte hi wo apne aap le leta hai.
 *
 *  Dono ka jawab ek hi shakal mein aata hai, to client ko farak hi
 *  nahi pad-ta ki peeche kaun hai.
 *
 *  `source` wapas bhejte hain — sirf debugging ke liye, UI use nahi
 *  karta.
 */

const MAPPLS_TOKEN_URL = "https://outpost.mappls.com/api/security/oauth/token";
const MAPPLS_SEARCH_URL = "https://atlas.mappls.com/api/places/search/json";
const PHOTON_URL = "https://photon.komoot.io/api/";

/** Bharat ka daayra — Photon ko isse bahar jaane se rokta hai */
const INDIA_BBOX = "68,6,98,36";

export type AddressSuggestion = {
  id: string;
  label: string;
  sublabel: string;
  address1: string;
  address2: string;
  city: string;
  state: string;
  pincode: string;
};

/* ── Mappls ─────────────────────────────────────────────────── */

let cachedToken: { token: string; type: string; expiresAt: number } | null = null;

async function mapplsToken(id: string, secret: string) {
  // 60 second pehle hi naya — beech raaste mein expire na ho
  if (cachedToken && cachedToken.expiresAt > Date.now() + 60_000) return cachedToken;

  const res = await fetch(MAPPLS_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: id,
      client_secret: secret,
    }),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Mappls token failed (${res.status})`);

  const j = (await res.json()) as {
    access_token: string;
    token_type: string;
    expires_in: number;
  };
  cachedToken = {
    token: j.access_token,
    type: j.token_type || "bearer",
    expiresAt: Date.now() + (j.expires_in ?? 3600) * 1000,
  };
  return cachedToken;
}

async function fromMappls(q: string, id: string, secret: string) {
  const { token, type } = await mapplsToken(id, secret);

  const url = new URL(MAPPLS_SEARCH_URL);
  url.searchParams.set("query", q);
  // Isi se structured `addressTokens` milta hai — bina iske ek lambi
  // string aati hai jise todna padta
  url.searchParams.set("tokenizeAddress", "true");
  url.searchParams.set("region", "IND");

  const res = await fetch(url, {
    headers: { Authorization: `${type} ${token}` },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Mappls search failed (${res.status})`);

  const j = (await res.json()) as {
    suggestedLocations?: {
      placeName?: string;
      placeAddress?: string;
      eLoc?: string;
      addressTokens?: Record<string, string | undefined>;
    }[];
  };

  return (j.suggestedLocations ?? []).slice(0, 6).map((s): AddressSuggestion => {
    const t = s.addressTokens ?? {};
    return {
      id: s.eLoc ?? `${s.placeName}-${s.placeAddress}`,
      label: s.placeName ?? "",
      sublabel: s.placeAddress ?? "",
      address1:
        [t.houseNumber, t.street].filter(Boolean).join(", ") || s.placeName || "",
      address2: [t.subLocality, t.locality].filter(Boolean).join(", "),
      city: t.city || t.village || t.district || "",
      state: t.state || "",
      pincode: t.pincode || "",
    };
  });
}

/* ── Photon (OpenStreetMap) ─────────────────────────────────── */

async function fromPhoton(q: string) {
  const url = new URL(PHOTON_URL);
  url.searchParams.set("q", q);
  url.searchParams.set("limit", "8");
  url.searchParams.set("lang", "en");
  url.searchParams.set("bbox", INDIA_BBOX);

  const res = await fetch(url, {
    // Photon ki policy asli User-Agent maangti hai
    headers: { "User-Agent": "dihat-checkout/1.0 (+https://dihat.in)" },
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`Photon failed (${res.status})`);

  const j = (await res.json()) as {
    features?: { properties?: Record<string, string | undefined> }[];
  };

  return (j.features ?? [])
    .map((f) => f.properties ?? {})
    /* bbox seema hai, deewar nahi — usme Nepal aur Bangladesh ke kinare
       bhi aa jaate hain (test mein Kathmandu ka natija aaya tha).
       Isliye desh khud check karte hain.

       Jinme sheher ya PIN hai bas wahi — bina inke sujhaav bharega
       kya? */
    .filter((p) => p.countrycode === "IN" && (p.city || p.postcode))
    .slice(0, 6)
    .map((p): AddressSuggestion => {
      const line1 = [p.housenumber, p.street || p.name].filter(Boolean).join(", ");
      return {
        id: `${p.osm_id ?? p.name}-${p.postcode ?? ""}`,
        label: p.name || p.street || "",
        sublabel: [p.street, p.district, p.city, p.state, p.postcode]
          .filter(Boolean)
          .join(", "),
        address1: line1 || p.name || "",
        address2: p.district || p.suburb || "",
        city: p.city || p.county || "",
        state: p.state || "",
        pincode: p.postcode || "",
      };
    });
}

/* ── Route ──────────────────────────────────────────────────── */

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams.get("q")?.trim() ?? "";

  // Do akshar pe sujhaav bekaar hota hai, aur Mappls ki har call ka
  // paisa lagta hai
  if (q.length < 3) {
    return NextResponse.json({ source: "none", suggestions: [] });
  }

  const id = process.env.MAPPLS_CLIENT_ID;
  const secret = process.env.MAPPLS_CLIENT_SECRET;

  if (id && secret) {
    try {
      return NextResponse.json({
        source: "mappls",
        suggestions: await fromMappls(q, id, secret),
      });
    } catch (err) {
      // Mappls chup — OSM pe gir jaate hain, checkout rukta nahi
      console.warn("[dihat] Mappls suggest failed, falling back:", err);
    }
  }

  try {
    return NextResponse.json({
      source: "photon",
      suggestions: await fromPhoton(q),
    });
  } catch (err) {
    console.warn("[dihat] Photon suggest failed:", err);
    // Dono gaye — dropdown nahi aayega, saada input chalta rahega
    return NextResponse.json({ source: "none", suggestions: [] });
  }
}
