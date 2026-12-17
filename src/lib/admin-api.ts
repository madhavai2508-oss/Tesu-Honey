"use client";

/**
 * ─────────────────────────────────────────────────────────────
 *  ADMIN API CLIENT
 * ─────────────────────────────────────────────────────────────
 *  Every backend call the admin portal makes goes through here.
 *
 *  WHERE THE TOKEN LIVES — and the trade-off:
 *
 *  The access token lasts fifteen minutes; the refresh token changes on
 *  every use (rotation). Both sit in localStorage.
 *
 *  JavaScript can read localStorage, which means an XSS hole would give up
 *  the token. An httpOnly cookie would be safer — but that would require the
 *  API to set a cross-origin cookie (SameSite=None; Secure) and a separate
 *  arrangement for CSRF on top.
 *
 *  For now, a short access token plus a rotating refresh plus server-side
 *  revocation (the AdminRefreshTokens table) is secure enough. When
 *  admin.dihat.in moves to its own domain, the cookie approach is the one to
 *  switch to.
 * ─────────────────────────────────────────────────────────────
 */

import { ApiError } from "@/lib/api";

/*
   The admin portal runs entirely in the browser, so it goes through the
   same-origin `/backend` path — the rewrite in next.config.ts carries it to
   the real API. Calling the API directly would mean listing every domain in
   the CORS allow-list.
*/
const BASE_URL = "/backend";

/* Deliberately still "tesu." — see `cart-store.tsx`. These are storage keys,
   not anything on display. Changing them would sign out every logged-in admin
   at once, for no benefit, so they stay. */
const ACCESS_KEY = "tesu.admin.access";
const REFRESH_KEY = "tesu.admin.refresh";
const USER_KEY = "tesu.admin.user";

export type AdminUser = { email: string; name: string; role: string };

export const adminAuth = {
  get accessToken() {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(ACCESS_KEY);
  },

  get user(): AdminUser | null {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as AdminUser;
    } catch {
      return null;
    }
  },

  save(accessToken: string, refreshToken: string, user: AdminUser) {
    localStorage.setItem(ACCESS_KEY, accessToken);
    localStorage.setItem(REFRESH_KEY, refreshToken);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
    notifyAuthChanged();
  },

  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
    notifyAuthChanged();
  },

  /** What each role is allowed to see and do */
  can(action: "manage" | "view"): boolean {
    const role = adminAuth.user?.role;
    if (!role) return false;
    // Staff handle fulfilment only — they cannot touch prices or settings
    return action === "view" ? true : role === "Owner" || role === "Admin";
  },
};

/*
   Auth state is presented to React as an "external store".

   localStorage does not exist on the server, so reading it in the middle of a
   render causes a hydration mismatch. useSyncExternalStore wants exactly two
   snapshots — null on the server, the real token on the client — and React
   handles the rest. Nothing has to call setState from inside an effect.
*/
const authListeners = new Set<() => void>();

export function subscribeToAuth(listener: () => void) {
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}

function notifyAuthChanged() {
  for (const listener of authListeners) listener();
}

/**
 * "Abhi pata hi nahi."
 *
 * Server pe localStorage hai hi nahi, isliye wahan token ka jawab "koi
 * token nahi" NAHI ho sakta — sahi jawab hai "main dekh hi nahi sakta".
 * Do alag baaton ko ek hi khaali string se kehna hi wo bug tha jo
 * print-bill wale naye tab mein pakda gaya: har poora page load pehle
 * render pe "logged out" dikhta tha, aur guard use sach maan kar login
 * page pe bhej deta tha — token localStorage mein padey hone ke bawajood.
 *
 * Ek alag nishaan se guard intezaar kar sakta hai — aur ye nishaan kabhi
 * kisi asli token se nahi takraayega: JWT teen base64 hisson ka hota hai,
 * usmein underscore se shuru hone wala aisa shabd ban hi nahi sakta.
 */
export const AUTH_UNKNOWN = "__unknown__";

/** The client snapshot. It returns a string so the reference is stable. */
export function getAuthSnapshot(): string {
  if (typeof window === "undefined") return AUTH_UNKNOWN;
  return localStorage.getItem(ACCESS_KEY) ?? "";
}

/** On the server the token cannot be read at all — that is not the same as absent. */
export function getAuthServerSnapshot(): string {
  return AUTH_UNKNOWN;
}

let refreshInFlight: Promise<boolean> | null = null;

/**
 * If the access token has expired, this refreshes and retries once. Only one
 * refresh ever runs, even if ten requests fail together — otherwise rotation
 * would have them invalidating each other's tokens.
 */
async function tryRefresh(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    if (!refreshToken) return false;

    try {
      const res = await fetch(`${BASE_URL}/api/admin/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) return false;

      const data = await res.json();
      localStorage.setItem(ACCESS_KEY, data.accessToken);
      localStorage.setItem(REFRESH_KEY, data.refreshToken);
      return true;
    } catch {
      return false;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

async function call<T>(path: string, init: RequestInit = {}, retry = true): Promise<T> {
  const token = adminAuth.accessToken;

  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      // A file upload must not set this: the browser adds multipart/form-data with its own boundary.
      ...(init.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  /* Login and refresh ARE the doors to auth — a 401 from them does not
     mean "the token went stale", it means "wrong email or password".
     They have to stay out of the refresh-and-retry below.

     They did not, once, and the result was this: on a wrong password the
     client would attempt a refresh (of a token that did not exist), fail,
     and show "Session expired. Please sign in again." — when there had
     never been a session. The server was plainly saying "Email or
     password is incorrect." and that message was being lost on the way.
     The account-locked message (423) never arrived either. */
  const isAuthEntry =
    path.startsWith("/api/admin/auth/login") ||
    path.startsWith("/api/admin/auth/refresh");

  if (res.status === 401 && retry && !isAuthEntry) {
    // The token has probably expired — refresh once and send it again
    if (await tryRefresh()) return call<T>(path, init, false);

    adminAuth.clear();
    throw new ApiError("Session expired. Please sign in again.", 401);
  }

  if (!res.ok) {
    let message = "";
    let fieldErrors: Record<string, string[]> | undefined;
    try {
      const body = await res.json();
      message = body.detail ?? body.error ?? body.title ?? "";
      fieldErrors = body.errors;
    } catch {
      /* Not JSON */
    }

    /* Reaching here means the response was not written by the API — some
       machine in between sent it: an IIS error page, a Vercel 502, or a
       proxy timeout. All of those have an HTML body, not JSON.

       This used to show only "Something went wrong." When the API crashed
       before it even started (the IIS "HTTP Error 500.30 — ASP.NET Core
       app failed to start" page), that single line was all the login
       screen said — no way to tell a wrong password from an API that was
       simply down. The status code is the one clue available, so it now
       travels with the message. */
    if (!message) {
      message =
        `The server did not respond properly (HTTP ${res.status}). ` +
        "The API may be down — try again in a minute.";
    }

    throw new ApiError(message, res.status, fieldErrors);
  }

  // 204 No Content
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

/* ═══════════════════════════════════════════════════════════
   TYPES
   ═══════════════════════════════════════════════════════════ */

export type AdminProduct = {
  productId: number;
  slug: string;
  name: string;
  shortName: string;
  size: string | null;
  unitPrice: number;
  compareAtPrice: number | null;
  hsnCode: string;
  gstRatePercent: number;
  isActive: boolean;
  sortOrder: number;
  onHand: number;
  reserved: number;
  available: number;
  lowStockThreshold: number;
  showStockCountBelow: number | null;
  allowBackorder: boolean;
  primaryImageUrl: string | null;
  updatedAt: string;
  isLowStock: boolean;
  isSoldOut: boolean;
};

export type AdminOrderSummary = {
  orderId: number;
  publicId: string;
  orderNumber: string;
  status: string;
  customerName: string;
  email: string;
  phone: string;
  shipCity: string;
  grandTotal: number;
  itemCount: number;
  placedAt: string;
  paidAt: string | null;
  /**
   * The moves this order may legally make, worked out on the server from the
   * same rules the detail page and the bulk endpoint use. Sent per row so the
   * list can offer them inline without the browser holding a second, driftable
   * copy of the transition map.
   */
  allowedNextStatuses: string[];
  /** Where the money is: Pending · Paid · Failed · Refunded. */
  paymentState: string;
  /** Where the goods are: Unfulfilled · Processing · … · Delivered. */
  fulfilmentState: string;
};

/** One recorded move in an order's life, straight from OrderStatusHistory. */
export type OrderTimelineEntry = {
  fromStatus: string | null;
  toStatus: string;
  note: string | null;
  changedBy: string;
  createdAt: string;
};

/** What the gateway did, in the gateway's own words. */
export type OrderPayment = {
  provider: string;
  status: string;
  method: string | null;
  providerOrderId: string;
  providerPaymentId: string | null;
  amount: number;
  failureReason: string | null;
  authorizedAt: string | null;
  capturedAt: string | null;
  failedAt: string | null;
};

/** The parcel, once someone has handed it over. */
export type OrderShipment = {
  shipmentId: number;
  courierName: string | null;
  awbNumber: string | null;
  trackingUrl: string | null;
  status: string;
  weightGrams: number | null;
  shippingCost: number | null;
  notes: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
};

export type ShipmentDraft = {
  courierName?: string | null;
  awbNumber?: string | null;
  trackingUrl?: string | null;
  weightGrams?: number | null;
  shippingCost?: number | null;
  notes?: string | null;
};

/** What a batch move reports back: what went, and what could not. */
export type BulkStatusResult = {
  status: string;
  moved: string[];
  skipped: { orderId: number; orderNumber?: string; reason: string }[];
};

export type Paged<T> = {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
};

/**
 * One row of the corporate gifting inbox.
 *
 * Every option field (`quantity`, `route`, `status`…) is the stored id, never
 * the label. The labels live in `app/admin/gifting-leads/lead-labels.ts`, so a
 * wording change on the form never has to rewrite old rows.
 *
 * Times are UTC. Earlier API builds sent them without a trailing `Z`, which the
 * browser would read as local time — always go through `parseUtc` in that file.
 */
export type AdminGiftingLeadSummary = {
  giftingLeadId: number;
  /** "DG-0009" — what the team says on the phone. */
  leadNumber: string;
  /** "2921C8B8" — what the buyer saw on the thank-you screen and quotes on WhatsApp. */
  reference: string;
  name: string;
  company: string;
  city: string;
  /** Ten digits, Indian mobile, without +91. */
  phone: string;
  /** The shop bundle key ("acacia-tulsi"). Null on leads from before the form asked. */
  giftType: string | null;
  quantity: string;
  /** yyyy-MM-dd, or null when the buyer has not decided. */
  deliveryDate: string | null;
  /** "A" = consultation offered, "B" = standard / WhatsApp. */
  route: string;
  tier: string;
  consultationStatus: string;
  status: string;
  assignedTo: string | null;
  receivedAt: string;
  meetingStartsAt: string | null;
  /** Set once the buyer's personal details were wiped. */
  erasedAt: string | null;
};

/** One recorded change in a lead's life, oldest first. */
export type GiftingLeadEvent = {
  eventType: string;
  fromValue: string | null;
  toValue: string | null;
  note: string | null;
  changedBy: string;
  createdAt: string;
};

/**
 * Another request from the same phone number. A buyer planning several gift
 * boxes sends one request per box, so these are the same buyer's other boxes.
 */
export type GiftingLeadSibling = {
  giftingLeadId: number;
  leadNumber: string;
  giftType: string | null;
  quantity: string;
  status: string;
  consultationStatus: string;
  receivedAt: string;
};

export type AdminGiftingLeadDetail = AdminGiftingLeadSummary & {
  publicId: string;
  budget: string;
  /** Comma-separated option ids. */
  recipients: string;
  /** Comma-separated option ids — may be empty. */
  requirements: string;
  note: string | null;
  email: string | null;
  consentAt: string;
  consentSource: string;
  source: string;
  /** The utm parameters as a JSON string, when the visit carried any. */
  campaignJson: string | null;
  routeRuleId: string;
  internalNotes: string | null;
  updatedAt: string;
  meetingEndsAt: string | null;
  meetingUrl: string | null;
  bookingUid: string | null;
  /** Every other request from this phone number, newest first. */
  otherRequests: GiftingLeadSibling[];
  timeline: GiftingLeadEvent[];
};

export type ProductPerformance = {
  productId: number | null;
  sku: string;
  name: string;
  views: number;
  uniqueViewers: number;
  addToCarts: number;
  uniqueAdders: number;
  unitsSold: number;
  revenue: number;
  viewToCartRate: number;
  cartToPurchaseRate: number;
};

/* ═══════════════════════════════════════════════════════════
   CALLS
   ═══════════════════════════════════════════════════════════ */

export type AdminCoupon = {
  couponId: number;
  code: string;
  description: string | null;
  discountType: "Percent" | "Flat" | "FreeShipping";
  discountValue: number;
  maxDiscountAmount: number | null;
  minOrderValue: number;
  maxRedemptions: number | null;
  maxPerCustomer: number | null;
  redemptionCount: number;
  startsAt: string | null;
  endsAt: string | null;
  isActive: boolean;
  firstOrderOnly: boolean;
  isListed: boolean;
  /** Each phone number may use the code on one order only */
  oncePerPhone: boolean;
  createdAt: string;
  updatedAt: string;
};

export type AdminBlogPost = {
  blogPostId: number;
  slug: string;
  title: string;
  excerpt: string | null;
  body: string;
  coverImageUrl: string | null;
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  seoTitle: string | null;
  seoDescription: string | null;
  keywords: string | null;
  coverImageAlt: string | null;
  noIndex: boolean;
};

/** What the Blog form sends. Used for create and for update (a full replace). */
export type SaveBlogPost = Pick<
  AdminBlogPost,
  "title" | "excerpt" | "body" | "coverImageUrl" | "isPublished" | "seoTitle" | "seoDescription" | "keywords" | "coverImageAlt" | "noIndex"
> & {
  /** The date shown on the post (UTC). Omit or null to keep the current one. */
  publishedAt?: string | null;
};

/** What the Coupons form sends. Used for create and for update (a full replace). */
export type SaveCoupon = Omit<AdminCoupon, "couponId" | "redemptionCount" | "createdAt" | "updatedAt">;

export const adminApi = {
  login: (email: string, password: string) =>
    call<{
      accessToken: string;
      refreshToken: string;
      user: AdminUser;
      mustChangePassword: boolean;
    }>("/api/admin/auth/login", { method: "POST", body: JSON.stringify({ email, password }) }),

  changePassword: (currentPassword: string, newPassword: string) =>
    call<{ ok: boolean }>("/api/admin/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ currentPassword, newPassword }),
    }),

  dashboard: () =>
    call<{
      today: { orders: number; revenue: number; averageOrderValue: number };
      awaitingFulfilment: number;
      lowStock: { slug: string; name: string; available: number }[];
    }>("/api/admin/dashboard"),

  // ---- Products ----
  products: (search?: string) =>
    call<AdminProduct[]>(
      `/api/admin/products${search ? `?search=${encodeURIComponent(search)}` : ""}`,
    ),

  product: (id: number) => call<AdminProduct>(`/api/admin/products/${id}`),

  createProduct: (body: Record<string, unknown>) =>
    call<AdminProduct>("/api/admin/products", { method: "POST", body: JSON.stringify(body) }),

  updateProduct: (id: number, body: Record<string, unknown>) =>
    call<AdminProduct>(`/api/admin/products/${id}`, { method: "PATCH", body: JSON.stringify(body) }),

  setInventory: (id: number, body: Record<string, unknown>) =>
    call<AdminProduct>(`/api/admin/products/${id}/inventory`, {
      method: "PUT",
      body: JSON.stringify(body),
    }),

  // ---- Blog ----
  blogPosts: () => call<AdminBlogPost[]>("/api/admin/blog"),

  createBlogPost: (body: SaveBlogPost) =>
    call<AdminBlogPost>("/api/admin/blog", { method: "POST", body: JSON.stringify(body) }),

  updateBlogPost: (id: number, body: SaveBlogPost) =>
    call<AdminBlogPost>(`/api/admin/blog/${id}`, { method: "PUT", body: JSON.stringify(body) }),

  deleteBlogPost: (id: number) => call<void>(`/api/admin/blog/${id}`, { method: "DELETE" }),

  /** Uploads one picture to the S3 bucket. `url` is its https address, ready to go in a post's cover or body. */
  uploadBlogImage: (file: File) => {
    const form = new FormData();
    form.append("file", file);
    return call<{ url: string }>("/api/admin/blog/images", { method: "POST", body: form });
  },

  // ---- Coupons ----
  coupons: () => call<AdminCoupon[]>("/api/admin/coupons"),

  createCoupon: (body: SaveCoupon) =>
    call<AdminCoupon>("/api/admin/coupons", { method: "POST", body: JSON.stringify(body) }),

  updateCoupon: (id: number, body: SaveCoupon) =>
    call<AdminCoupon>(`/api/admin/coupons/${id}`, { method: "PUT", body: JSON.stringify(body) }),

  deleteCoupon: (id: number) => call<void>(`/api/admin/coupons/${id}`, { method: "DELETE" }),

  // ---- Orders ----
  orders: (params: {
    search?: string;
    status?: string;
    page?: number;
    sortBy?: string;
    sortDesc?: boolean;
  }) => {
    const q = new URLSearchParams();
    if (params.search) q.set("search", params.search);
    if (params.status) q.set("status", params.status);
    if (params.sortBy) q.set("sortBy", params.sortBy);
    if (params.sortDesc !== undefined) q.set("sortDesc", String(params.sortDesc));
    q.set("page", String(params.page ?? 1));
    q.set("pageSize", "25");
    return call<Paged<AdminOrderSummary>>(`/api/admin/orders?${q}`);
  },

  order: (id: number) => call<Record<string, unknown>>(`/api/admin/orders/${id}`),

  /**
   * Moves one order. `reason` is only meant for a cancellation or a refund —
   * it lands on the order itself, where a credit note or a dispute can find it,
   * rather than in the timeline note.
   */
  setOrderStatus: (id: number, status: string, note?: string, reason?: string) =>
    call<{ ok: boolean; status: string }>(`/api/admin/orders/${id}/status`, {
      method: "POST",
      body: JSON.stringify({ status, note, reason }),
    }),

  /** The same move applied to a selection. Reports what could not go. */
  bulkOrderStatus: (orderIds: number[], status: string) =>
    call<BulkStatusResult>("/api/admin/orders/bulk-status", {
      method: "POST",
      body: JSON.stringify({ orderIds, status }),
    }),

  /**
   * Puts fulfilment back one step. Payment is never touched — the server
   * refuses any revert that would move it.
   *
   * The typed order number is re-checked there too; the dialog's copy of that
   * check is a courtesy, not the guard.
   */
  revertOrderStatus: (id: number, confirm: string, reason: string) =>
    call<{
      ok: boolean;
      status: string;
      from: string;
      /** The fulfilment view either side of the move — what actually changed. */
      fulfilment: string;
      fulfilmentFrom: string;
    }>(`/api/admin/orders/${id}/revert`, {
      method: "POST",
      body: JSON.stringify({ confirm, reason }),
    }),

  /**
   * The tax invoice for an order.
   *
   * 404 means the order was never paid, and that is the correct answer — there is
   * nothing to invoice. The print page says so rather than showing an empty bill.
   */
  invoice: (id: number) => call<AdminInvoice>(`/api/admin/orders/${id}/invoice`),

  saveOrderNotes: (id: number, notes: string) =>
    call<{ ok: boolean }>(`/api/admin/orders/${id}/notes`, {
      method: "PUT",
      body: JSON.stringify({ notes }),
    }),

  saveShipment: (id: number, shipment: ShipmentDraft) =>
    call<OrderShipment>(`/api/admin/orders/${id}/shipment`, {
      method: "PUT",
      body: JSON.stringify(shipment),
    }),

  // ---- Analytics ----
  analytics: (days: number) =>
    call<{
      days: number;
      products: ProductPerformance[];
      totals: { views: number; addToCarts: number; unitsSold: number; revenue: number };
    }>(`/api/admin/analytics/products?days=${days}`),

  // ---- Settings ----
  settings: () => call<Record<string, string>>("/api/admin/settings"),

  setSetting: (key: string, value: string) =>
    call<{ ok: boolean }>(`/api/admin/settings/${encodeURIComponent(key)}`, {
      method: "PUT",
      body: JSON.stringify({ value }),
    }),

  lookups: () =>
    call<{
      orderStatuses: { value: string; allowedNext: string[] }[];
      stockReasons: string[];
    }>("/api/admin/reference/lookups"),

  // ---- Gifting leads ----
  /** The inbox, newest first. `q` also matches "DG-0009" and the 8-character reference. */
  giftingLeads: (params: {
    status?: string;
    route?: string;
    q?: string;
    from?: string;
    to?: string;
    page?: number;
  }) => {
    const q = new URLSearchParams();
    if (params.status) q.set("status", params.status);
    if (params.route) q.set("route", params.route);
    if (params.q) q.set("q", params.q);
    if (params.from) q.set("from", params.from);
    if (params.to) q.set("to", params.to);
    q.set("page", String(params.page ?? 1));
    q.set("pageSize", "50");
    return call<Paged<AdminGiftingLeadSummary>>(`/api/admin/gifting-leads?${q}`);
  },

  giftingLead: (id: number) =>
    call<AdminGiftingLeadDetail>(`/api/admin/gifting-leads/${id}`),

  /** Moves a lead along the pipeline. The note lands in its timeline. */
  setGiftingLeadStatus: (id: number, status: string, note?: string) =>
    call<{ ok: boolean }>(`/api/admin/gifting-leads/${id}/status`, {
      method: "POST",
      body: JSON.stringify({ status, note: note || null }),
    }),

  /** Free text — whoever is handling it. Empty clears it. */
  assignGiftingLead: (id: number, assignedTo: string) =>
    call<{ ok: boolean }>(`/api/admin/gifting-leads/${id}/assignee`, {
      method: "PUT",
      body: JSON.stringify({ assignedTo: assignedTo || null }),
    }),

  /** Replaces the team's notes (2,000 characters at most). */
  saveGiftingLeadNotes: (id: number, notes: string) =>
    call<{ ok: boolean }>(`/api/admin/gifting-leads/${id}/notes`, {
      method: "PUT",
      body: JSON.stringify({ notes }),
    }),

  /**
   * Wipes the buyer's personal details for good. Owner and Admin only — Staff
   * get a 403.
   *
   * `confirm` must be the lead number; the server re-checks it, so the dialog's
   * own check is a courtesy, not the guard.
   */
  eraseGiftingLead: (id: number, confirm: string) =>
    call<{ ok: boolean }>(`/api/admin/gifting-leads/${id}/erase`, {
      method: "POST",
      body: JSON.stringify({ confirm }),
    }),
};

export { ApiError };

/**
 * A tax invoice, exactly as the server issued it.
 *
 * Nothing in here is recomputed in the browser. The numbers were frozen the
 * moment the invoice was raised, and the print page's only job is to lay them
 * out — a bill that quietly recalculated itself would stop matching the copy the
 * customer already has.
 */
export type AdminInvoice = {
  invoice: {
    invoiceNumber: string;
    financialYear: string;
    invoiceDate: string;
    sellerLegalName: string;
    sellerGstin: string | null;
    sellerAddress: string;
    sellerStateCode: string;
    buyerName: string;
    buyerAddress: string;
    buyerGstin: string | null;
    placeOfSupplyCode: string;
    taxableValue: number;
    cgstAmount: number;
    sgstAmount: number;
    igstAmount: number;
    totalTaxAmount: number;
    grandTotal: number;
  };
  seller: {
    fssai: string | null;
    city: string | null;
    state: string | null;
    pincode: string | null;
    email: string | null;
    phone: string | null;
    website: string | null;
  };
  orderNumber: string;
  orderPlacedAt: string;
  buyerPhone: string;
  buyerEmail: string | null;
  placeOfSupplyName: string;
  isInterState: boolean;
  lines: {
    productName: string;
    size: string | null;
    hsnCode: string | null;
    qty: number;
    unitPrice: number;
    grossAmount?: number;
    discount: number;
    gstRatePercent: number;
    taxableValue: number;
    taxAmount: number;
    lineTotal: number;
  }[];
  itemsSubtotal: number;
  discountAmount: number;
  couponCode: string | null;
  shippingCharge: number;
  roundOff: number;
  paymentStatus: string;
  paymentMethod: string | null;
  paymentReference: string | null;
};
