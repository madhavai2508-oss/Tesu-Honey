/**
 * ─────────────────────────────────────────────────────────────
 *  DIHAT API CLIENT
 * ─────────────────────────────────────────────────────────────
 *  Ye file .NET backend se baat karti hai.
 *
 *  Pehle products, prices aur shipping sab `src/content/products.ts` aur
 *  `site.ts` mein likhe the — matlab price badalne ke liye bhi deploy karna
 *  padta tha. Ab wo sab database mein hai aur yahan se aata hai.
 *
 *  SABSE ZAROORI BAAT: daam ka hisaab HAMESHA server pe hota hai.
 *  Client sirf ye batata hai ki usko KYA chahiye — kitne ka, ye nahi.
 *  Isliye cart aur checkout dono `/api/cart/price` se number lete hain.
 * ─────────────────────────────────────────────────────────────
 */

import type { ShippingSlab } from "./shipping";

/**
 * Backend ka URL — server aur browser ke liye ALAG.
 *
 *   Server pe (SSR, build)  →  API ka asli URL, seedha. Bech mein koi hop nahi.
 *   Browser mein            →  `/backend/...`, yaani apni hi site.
 *                              next.config.ts ka rewrite use API tak pahunchata hai.
 *
 * Browser ko same-origin rakhne ki wajah: seedha call karne pe CORS lagta hai,
 * aur API ki allowed-origins list mein har domain likhna padta hai. tesuhoney.com
 * us list mein nahi tha, isliye live site pe cart aur checkout block ho rahe the.
 * Same-origin mein wo problem hoti hi nahi.
 *
 * Vercel pe `NEXT_PUBLIC_API_URL` set karna abhi bhi ZAROORI hai — rewrite ka
 * destination wahin se banta hai.
 */
const SERVER_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5219";
const BROWSER_BASE_URL = "/backend";

/**
 * Ye branch sirf fetch ka URL chunta hai — render hone wale HTML mein kahin nahi
 * jaata, isliye hydration mismatch nahi hota.
 */
const BASE_URL =
  typeof window === "undefined" ? SERVER_BASE_URL : BROWSER_BASE_URL;

/** Backend down ho to page crash na ho — isse pakad ke handle karte hain */
/** A coupon as the checkout list shows it. */
export type OfferedCoupon = {
  code: string;
  description: string | null;
  discountType: "Percent" | "Flat" | "FreeShipping";
  discountValue: number;
  maxDiscountAmount: number | null;
  minOrderValue: number;
  firstOrderOnly: boolean;
  endsAt: string | null;
};

/** A blog post as the list shows it. */
export type BlogPostSummary = {
  slug: string;
  title: string;
  excerpt: string | null;
  coverImageUrl: string | null;
  /** What the cover picture shows (alt text). */
  coverImageAlt: string | null;
  /** Comma-separated search words set in the admin. */
  keywords: string | null;
  /** True = asked search engines not to list it; left out of the sitemap. */
  noIndex: boolean;
  publishedAt: string | null;
  updatedAt: string;
};

/** One published post. The body is plain text with a few markers (see BlogBody). */
export type BlogPost = BlogPostSummary & {
  body: string;
  /** Search-result headline / snippet; null = use the title / subtitle. */
  seoTitle: string | null;
  seoDescription: string | null;
};

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly fieldErrors?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type FetchOptions = RequestInit & {
  /** Next ka cache — kitni der baad dobara maangna hai */
  revalidate?: number | false;
  tags?: string[];
};

async function request<T>(path: string, options: FetchOptions = {}): Promise<T> {
  const { revalidate, tags, ...init } = options;

  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...init.headers,
    },
    // Next 16 mein fetch by default cache NAHI hota. Catalog jaisi cheezein
    // har request pe DB se laana bekaar hai, isliye jahan theek ho wahan
    // revalidate de dete hain.
    ...(revalidate !== undefined || tags
      ? { next: { ...(revalidate !== undefined && { revalidate }), ...(tags && { tags }) } }
      : {}),
  });

  if (!res.ok) {
    let message = "Something went wrong. Please try again.";
    let fieldErrors: Record<string, string[]> | undefined;

    try {
      const body = await res.json();
      // ASP.NET ProblemDetails: `detail` normal error, `errors` form validation
      message = body.detail ?? body.error ?? body.title ?? message;
      fieldErrors = body.errors;
    } catch {
      // JSON nahi tha — upar wala default message hi chalega
    }

    throw new ApiError(message, res.status, fieldErrors);
  }

  return res.json() as Promise<T>;
}

/* ═══════════════════════════════════════════════════════════
   TYPES — backend ke response se match karte hain
   ═══════════════════════════════════════════════════════════ */

export type ApiProduct = {
  slug: string;
  name: string;
  shortName: string;
  price: number;
  compareAtPrice: number | null;
  shortDescription: string | null;
  description: string[];
  size: string | null;
  inStock: boolean;
  /** Sirf tab aata hai jab stock kam ho — warna null */
  stockLeft: number | null;
  /** Ek order mein isse zyada nahi le sakte — admin limit aur asli stock, dono ka kam wala */
  maxPurchaseQty: number;
  images: { box: string | null; bottle: string | null };
};

export type ApiBundle = {
  key: string;
  name: string;
  imageUrl: string | null;
  price: number;
  slugs: string[];
  contents: { slug: string; name: string; shortName: string; qty: number }[];
  inStock: boolean;
  maxPurchaseQty: number;
};

/** Cart ki ek line — poori tarah server pe priced */
export type PricedLine = {
  lineId: string;
  kind: "product" | "gift";
  slug?: string | null;
  slugs?: string[] | null;
  title: string;
  subtitle: string | null;
  imageUrl: string | null;
  href: string | null;
  qty: number;
  maxQty: number;
  unitPrice: number;
  lineTotal: number;
};

export type PricedCart = {
  /** The code the server accepted, if any. Null while none is in force. */
  couponCode?: string | null;
  couponDescription?: string | null;
  /** Why the offered code was refused — a sentence meant for the shopper. */
  couponRejection?: string | null;
  lines: PricedLine[];
  subtotal: number;
  shipping: number;
  discount: number;
  total: number;
  itemCount: number;
  /** Jars, not lines — a 4-jar gift box counts as four. Shipping is read against this. */
  jarCount?: number;
  /** More jars than the shipping ladder covers: ask for a quotation, no checkout. */
  needsQuotation?: boolean;
  /** "Tulsi sold out ho gaya" jaisi baatein — user ko dikhani chahiye */
  notices: string[];
  tax: {
    taxableValue: number;
    cgst: number;
    sgst: number;
    igst: number;
    total: number;
    isInterState: boolean;
  };
  rules: {
    freeShippingAbove: number | null;
    shippingFlatRate: number;
    /** Empty or missing while the API predates jar-count shipping. */
    shippingSlabs?: ShippingSlab[];
    maxQtyPerProduct: number;
    maxQtyPerBundle: number;
  };
};

export type StateOption = { code: string; name: string };

export type CheckoutFormConfig = {
  states: StateOption[];
  sellerStateCode: string;
  shipping: { flatRate: number; freeAbove: number | null; slabs?: ShippingSlab[] };
  limits: { maxQtyPerProduct: number; maxQtyPerBundle: number };
  /** Whether cash on delivery may be offered, and up to what order value. */
  cod: { enabled: boolean; maxOrderValue: number };
  requirePhone: boolean;
  storeOpen: boolean;
  currency: string;
};

export type PincodeLookup = {
  pincode: string;
  stateCode: string | null;
  stateName: string | null;
  city: string | null;
  serviceable: boolean;
  codAvailable: boolean;
  estimatedDays: number | null;
  /** false = PIN ke pehle do ank se andaaza lagaya hai, user se confirm karao */
  confident: boolean;
};

export type CheckoutSession = {
  orderNumber: string;
  /** The ORDER's own id — not the gateway's. Needed to fetch the bill. */
  orderPublicId: string;
  orderId: string;
  keyId: string;
  /**
   * True only for an allow-listed test order placed while no gateway is
   * configured. There is nothing to pay, so the payment step is skipped.
   */
  paymentBypassed?: boolean;
  /** True for a cash-on-delivery order: there is no gateway step at all. */
  cashOnDelivery?: boolean;
  amount: number;
  currency: string;
  totals: {
    subtotal: number;
    shipping: number;
    discount: number;
    total: number;
    lines: PricedLine[];
  };
};

/** Cart line jo hum server ko bhejte hain — sirf "kya chahiye", daam nahi */
export type CartLineRequest =
  | { kind: "product"; slug: string; qty: number }
  | { kind: "gift"; slugs: string[]; qty: number };

/**
 * Backend na mile to page CRASH na ho — fallback de do.
 *
 * Ye zaroori kyun hai: build ke waqt Next har page ko pehle se banata hai.
 * Agar us waqt API tak nahi pahuncha jaa sakta (API abhi deploy nahi hui,
 * ya `NEXT_PUBLIC_API_URL` set nahi hai), to poora deploy fail ho jaata tha.
 *
 * Ab aisa hone pe site deploy ho jaati hai, bas catalog khaali dikhta hai —
 * aur agli revalidate pe apne aap bhar jaata hai. Log mein saaf warning
 * jaati hai taaki chupke se khaali shop live na ho jaaye.
 *
 * Dhyan do: ye SIRF padhne wale (catalog) calls ke liye hai. Checkout aur
 * cart pricing kabhi chup-chaap fail nahi hote — wahan galat chup rehna
 * customer ka paisa kha sakta hai.
 */
export async function safeRead<T>(
  promise: Promise<T>,
  fallback: T,
  label: string,
): Promise<T> {
  try {
    return await promise;
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error);
    console.warn(
      `[dihat] ${label} API se nahi aaya (${BASE_URL}): ${reason}. ` +
        `Khaali content ke saath aage badh rahe hain. ` +
        `Deploy pe ye dikhe to NEXT_PUBLIC_API_URL check karo aur API chalu hai ya nahi.`,
    );
    return fallback;
  }
}

export type CustomerInput = {
  name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  pincode: string;
  stateCode: string;
};

/* ═══════════════════════════════════════════════════════════
   CATALOG  (server components ke liye — cached)
   ═══════════════════════════════════════════════════════════ */

/**
 * Catalog 5 minute cache hota hai. Admin se price ya stock badle to itni der
 * mein site pe aa jaayega. `tags` isliye hai ki baad mein `revalidateTag`
 * se turant refresh kara sakein.
 */
// `as const` jaan-bujh ke nahi — wo `tags` ko readonly bana deta hai aur
// Next ka fetch mutable string[] maangta hai.
const CATALOG_CACHE: FetchOptions = { revalidate: 300, tags: ["catalog"] };

/**
 * ─────────────────────────────────────────────────────────────
 *  A FAILURE MUST NOT BE ALLOWED TO STICK
 * ─────────────────────────────────────────────────────────────
 *  Next stores whatever a cached fetch returns for the whole
 *  `revalidate` window — a 500 included. The API is on shared hosting
 *  and goes cold when it is idle, so one slow wake-up during a deploy
 *  was enough to park a failure in the cache for five minutes.
 *
 *  For five minutes after that, EVERY visitor got the same thing:
 *  `request` threw, `safeRead` swallowed it and handed back an empty
 *  list, and the shop rendered with no prices on any product. No error,
 *  no empty state, nothing on screen to say the catalogue had not
 *  loaded. It then fixed itself, which is what made it so easy to
 *  dismiss as a fluke.
 *
 *  So on failure we go once more without the cache. `no-store` reads
 *  straight from the API, past whatever is stored, which turns a
 *  five-minute priceless shop into one extra request. If the API is
 *  genuinely down the second attempt fails too and `safeRead` still
 *  catches it — the page degrades exactly as before, just not for
 *  minutes after the API has recovered.
 *
 *  Only the catalogue uses this. Carts and orders are not cached, so
 *  they never had the problem.
 * ─────────────────────────────────────────────────────────────
 */
async function cachedRead<T>(path: string, options: FetchOptions): Promise<T> {
  try {
    return await request<T>(path, options);
  } catch {
    /* `revalidate` and `tags` are dropped deliberately: Next rejects
       `no-store` alongside them, and the whole point is to bypass the
       entry that is holding the failure. */
    return request<T>(path, { cache: "no-store" });
  }
}

export const api = {
  products: () => cachedRead<ApiProduct[]>("/api/catalog/products", CATALOG_CACHE),

  product: (slug: string) =>
    cachedRead<ApiProduct>(`/api/catalog/products/${encodeURIComponent(slug)}`, CATALOG_CACHE),

  bundles: () => cachedRead<ApiBundle[]>("/api/catalog/bundles", CATALOG_CACHE),

  checkoutForm: () =>
    request<CheckoutFormConfig>("/api/reference/checkout-form", {
      revalidate: 300,
      tags: ["settings"],
    }),

  /** Coupons the shop chooses to show at checkout. Typed codes work whether or not they are listed. */
  availableCoupons: () =>
    request<OfferedCoupon[]>("/api/coupons/available", { revalidate: 60 }),

  /** Published blog posts, newest first. */
  blogPosts: () => request<BlogPostSummary[]>("/api/blog", { revalidate: 60 }),

  /** One published post. A draft or unknown address throws ApiError with status 404. */
  blogPost: (slug: string) =>
    request<BlogPost>(`/api/blog/${encodeURIComponent(slug)}`, { revalidate: 60 }),

  pincode: (pincode: string) =>
    request<PincodeLookup>(`/api/reference/pincode/${encodeURIComponent(pincode)}`, {
      revalidate: 3600,
    }),

  /* ── Cart aur checkout — hamesha taaza, kabhi cache nahi ────────── */

  /** Cart ka daam server se — stock aur limit bhi yahin check hote hain */
  priceCart: (lines: CartLineRequest[], stateCode?: string, couponCode?: string) =>
    request<PricedCart>("/api/cart/price", {
      method: "POST",
      body: JSON.stringify({ lines, stateCode: stateCode ?? null, couponCode: couponCode ?? null }),
      cache: "no-store",
    }),

  /** Order banata hai, stock rok deta hai, aur Razorpay order kholta hai */
  startCheckout: (
    lines: CartLineRequest[],
    customer: CustomerInput,
    couponCode?: string | null,
    paymentMethod?: "prepaid" | "cod",
  ) =>
    request<CheckoutSession>("/api/checkout", {
      method: "POST",
      // Backend flat body leta hai: { lines, name, email, phone, address, ... }
      body: JSON.stringify({
        lines,
        ...customer,
        couponCode: couponCode || null,
        paymentMethod: paymentMethod ?? "prepaid",
      }),
      cache: "no-store",
    }),

  /** Payment ke baad signature verify — iske bina koi bhi nakli success bhej sakta hai */
  verifyPayment: (payload: {
    razorpayOrderId: string;
    razorpayPaymentId: string;
    razorpaySignature: string;
  }) =>
    request<{ ok: boolean; orderNumber: string; orderId: string }>(
      "/api/checkout/verify",
      { method: "POST", body: JSON.stringify(payload), cache: "no-store" },
    ),

  /**
   * The tax invoice for an order, by its public id.
   *
   * No token: the id is an unguessable GUID and is the same key `order()` below
   * already uses. What this returns is that order, laid out as a bill.
   */
  invoice: (publicId: string) =>
    request<unknown>(`/api/orders/${publicId}/invoice`, { cache: "no-store" }),

  order: (publicId: string) =>
    request<{
      orderNumber: string;
      status: string;
      placedAt: string;
      total: number;
      lines: { name: string; qty: number; lineTotal: number; imageUrl: string | null }[];
    }>(`/api/orders/${encodeURIComponent(publicId)}`, { cache: "no-store" }),
};
