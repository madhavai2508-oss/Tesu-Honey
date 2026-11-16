"use client";

/**
 * ─────────────────────────────────────────────────────────────
 *  GRAHAK KA APNA KHAATA
 * ─────────────────────────────────────────────────────────────
 *  Sign-in aur "meri orders" — dono yahin se.
 *
 *  PASSWORD KYUN NAHI:
 *  Sign-in mobile pe aaye code se hota hai, password se nahi. Ek
 *  shahad ki dukaan ke liye ye behtar hai — jo password saal mein do
 *  baar use hota hai wo ya to bhula diya jaata hai ya kahin aur se
 *  dohraya jaata hai, aur dono soorat mein khatra hamara ban jaata
 *  hai. Code har baar naya hota hai, das minute mein mar jaata hai,
 *  aur bhoolne ki koi cheez hi nahi bachti.
 *
 *  EMAIL KYUN, MOBILE NAHI:
 *  Mobile behtar hota — SMS padha jaata hai, email promotions tab
 *  mein pada rehta hai. Par Bharat mein OTP SMS bhejne se pehle DLT
 *  registration chahiye, jo hafton ka kaagazi kaam hai. SMS ka poora
 *  rasta bana hua hai aur usi din chalu ho jaayega; tab tak email,
 *  jisme na registration lagta hai na paisa.
 *
 *  TOKEN KAHAN RAHTA HAI:
 *  localStorage mein, admin portal ki tarah. Grahak ke khaate mein
 *  sirf uske apne order dikhte hain — na daam badalta hai, na stock —
 *  isliye admin wale hisaab se yahan risk kam hai. Wahi trade-off,
 *  chhote daanv pe.
 * ─────────────────────────────────────────────────────────────
 */

import { ApiError } from "@/lib/api";

const BASE_URL = "/backend";

const ACCESS_KEY = "dihat.customer.access";
const REFRESH_KEY = "dihat.customer.refresh";
const USER_KEY = "dihat.customer.user";

export type Customer = { id: string; name: string | null; phone: string | null };

/* ── Store ─────────────────────────────────────────────────────
   Wahi useSyncExternalStore wala dhaancha jo admin shell mein hai,
   usi bug se bachne ke liye: server pe token PADHA HI NAHI JA SAKTA,
   aur wo "logged out" ke barabar nahi hai. */

const listeners = new Set<() => void>();

export function subscribeToCustomer(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function notify() {
  for (const listener of listeners) listener();
}

/** "Abhi pata nahi" — server render pe token tak pahunch hi nahi hai. */
export const CUSTOMER_UNKNOWN = "__unknown__";

export function getCustomerSnapshot(): string {
  if (typeof window === "undefined") return CUSTOMER_UNKNOWN;
  return localStorage.getItem(ACCESS_KEY) ?? "";
}

export function getCustomerServerSnapshot(): string {
  return CUSTOMER_UNKNOWN;
}

export const customerAuth = {
  get accessToken() {
    if (typeof window === "undefined") return null;
    return localStorage.getItem(ACCESS_KEY);
  },

  get customer(): Customer | null {
    if (typeof window === "undefined") return null;
    const raw = localStorage.getItem(USER_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as Customer;
    } catch {
      return null;
    }
  },

  save(accessToken: string, refreshToken: string, customer: Customer) {
    localStorage.setItem(ACCESS_KEY, accessToken);
    localStorage.setItem(REFRESH_KEY, refreshToken);
    localStorage.setItem(USER_KEY, JSON.stringify(customer));
    notify();
  },

  clear() {
    localStorage.removeItem(ACCESS_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
    notify();
  },
};

/* ── Refresh ───────────────────────────────────────────────────
   Access token pandrah minute chalta hai. Ek hi refresh chalta hai
   chahe teen request ek saath fail hon — warna rotation mein wo ek
   doosre ka token mardete. */

let refreshInFlight: Promise<boolean> | null = null;

async function tryRefresh(): Promise<boolean> {
  if (refreshInFlight) return refreshInFlight;

  refreshInFlight = (async () => {
    const refreshToken = localStorage.getItem(REFRESH_KEY);
    if (!refreshToken) return false;

    try {
      const res = await fetch(`${BASE_URL}/api/auth/refresh`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
      });

      if (!res.ok) return false;

      const data = await res.json();
      localStorage.setItem(ACCESS_KEY, data.accessToken);
      localStorage.setItem(REFRESH_KEY, data.refreshToken);
      notify();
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
  const token = customerAuth.accessToken;

  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  /* Sign-in ke apne raaste ko refresh-and-retry se bahar rakha hai:
     wahan 401 ka matlab "token puraana" nahi, "code galat" hota hai —
     aur asli wajah gum ho jaati. */
  const isAuthEntry = path.startsWith("/api/auth/");

  if (res.status === 401 && retry && !isAuthEntry) {
    if (await tryRefresh()) return call<T>(path, init, false);

    customerAuth.clear();
    throw new ApiError("Please sign in again.", 401);
  }

  if (!res.ok) {
    let message = "";
    try {
      const body = await res.json();
      message = body.detail ?? body.error ?? body.title ?? "";
    } catch {
      /* Not JSON — some machine in between answered, not the API */
    }

    throw new ApiError(
      message ||
        `The server did not respond properly (HTTP ${res.status}). Please try again.`,
      res.status,
    );
  }

  if (res.status === 204) return undefined as T;
  return (await res.json()) as T;
}

export const accountApi = {
  /**
   * Emails a six-digit code and returns the challenge it belongs to.
   *
   * `devCode` comes back ONLY from a development API, where there is no mail
   * server to deliver anything. In production the field is always null — the
   * server decides that, not this file.
   */
  requestCode: (email: string) =>
    call<{
      challengeId: string;
      resendAfterSeconds: number | null;
      devCode: string | null;
    }>("/api/auth/otp/request", {
      method: "POST",
      body: JSON.stringify({ email }),
    }),

  /** Exchanges the code for a session. */
  verifyCode: async (challengeId: string, code: string) => {
    const data = await call<{
      accessToken: string;
      refreshToken: string;
      customer: Customer;
    }>("/api/auth/otp/verify", {
      method: "POST",
      body: JSON.stringify({ challengeId, code }),
    });

    customerAuth.save(data.accessToken, data.refreshToken, data.customer);
    return data.customer;
  },

  orders: () => call<OrderSummary[]>("/api/me/orders"),

  order: (publicId: string) => call<OrderDetail>(`/api/me/orders/${publicId}`),
};

export type OrderSummary = {
  id: string;
  orderNumber: string;
  placedAt: string;
  itemCount: number;
  total: number;
  status: string;
  /** Pending · Paid · Failed · Refunded */
  payment: string;
  /** Unfulfilled · Processing · Shipped · Delivered · Cancelled · Returned */
  fulfilment: string;
};

export type OrderDetail = {
  id: string;
  orderNumber: string;
  placedAt: string;
  status: string;
  payment: string;
  fulfilment: string;
  cancelReason: string | null;
  lines: {
    name: string;
    size: string | null;
    qty: number;
    unitPrice: number;
    lineTotal: number;
    imageUrl: string | null;
  }[];
  totals: {
    subtotal: number;
    discount: number;
    couponCode: string | null;
    shipping: number;
    tax: number;
    total: number;
  };
  shipTo: {
    name: string;
    address: string;
    city: string;
    pincode: string;
    phone: string;
  };
  /** Null until the parcel is handed to a courier. */
  tracking: {
    courier: string | null;
    awb: string | null;
    url: string | null;
    shippedAt: string | null;
    deliveredAt: string | null;
  } | null;
  invoiceNumber: string | null;
  timeline: { status: string; label: string; at: string }[];
};
