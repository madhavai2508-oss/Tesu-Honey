"use client";

/**
 * ─────────────────────────────────────────────────────────────
 *  ADMIN API CLIENT
 * ─────────────────────────────────────────────────────────────
 *  Admin portal ke saare backend calls yahan se jaate hain.
 *
 *  TOKEN KAHAN RAKHTE HAIN — aur uska trade-off:
 *
 *  Access token sirf 15 minute chalta hai, refresh token har istemaal pe
 *  badal jaata hai (rotation). Dono localStorage mein hain.
 *
 *  localStorage ko JavaScript padh sakta hai, matlab XSS ho to token chura
 *  liya jaayega. Isse behtar hai httpOnly cookie — par uske liye API ko
 *  cross-origin cookie set karni padegi (SameSite=None; Secure) aur usme
 *  CSRF ka alag intezaam karna padega.
 *
 *  Abhi ke liye chhota access token + rotating refresh + server-side revoke
 *  (AdminRefreshTokens table) kaafi surakshit hai. Jab admin.dihat.in
 *  alag domain pe jaayega, tab cookie wale tareeke pe shift karna chahiye.
 * ─────────────────────────────────────────────────────────────
 */

import { ApiError } from "@/lib/api";

/*
   Admin portal poora browser mein chalta hai, isliye same-origin `/backend`
   se jaata hai — next.config.ts ka rewrite use asli API tak pahunchata hai.
   Seedha API call karne pe CORS list mein har domain likhna padta.
*/
const BASE_URL = "/backend";

/* JAAN-BUJH KE "tesu." — dekho `cart-store.tsx`. Ye storage ki chaabiyan
   hain, dikhne wale naam nahi. Badalne pe har logged-in admin turant logout
   ho jaayega. Faayda kuch nahi, isliye rehne diya. */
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

  /** Role ke hisaab se kya-kya dikhana hai */
  can(action: "manage" | "view"): boolean {
    const role = adminAuth.user?.role;
    if (!role) return false;
    // Staff sirf fulfilment kar sakta hai — price aur settings nahi chhu sakta
    return action === "view" ? true : role === "Owner" || role === "Admin";
  },
};

/*
   Auth state ko React ke saamne ek "external store" ki tarah rakhte hain.

   localStorage server pe hota hi nahi, isliye use render ke beech seedha
   padhna hydration mismatch karta hai. useSyncExternalStore ke liye ye do
   snapshot chahiye — server pe null, client pe asli token — aur React khud
   sambhal leta hai. Isse effect ke andar setState karne ki zarurat nahi padti.
*/
const authListeners = new Set<() => void>();

export function subscribeToAuth(listener: () => void) {
  authListeners.add(listener);
  return () => authListeners.delete(listener);
}

function notifyAuthChanged() {
  for (const listener of authListeners) listener();
}

/** Client snapshot. String hi lautata hai taaki reference har baar na badle. */
export function getAuthSnapshot(): string {
  if (typeof window === "undefined") return "";
  return localStorage.getItem(ACCESS_KEY) ?? "";
}

/** Server pe token hota hi nahi. */
export function getAuthServerSnapshot(): string {
  return "";
}

let refreshInFlight: Promise<boolean> | null = null;

/**
 * Access token expire ho gaya to refresh karke ek baar dobara try karta hai.
 * Ek hi refresh chalti hai chahe 10 request saath fail hon — warna rotation
 * ke chakkar mein ek doosre ka token invalid kar dete.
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
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init.headers,
    },
  });

  /* Login aur refresh KHUD auth ke darwaze hain — inka 401 ka matlab
     "token purana ho gaya" nahi hota, "galat email/password" hota hai.
     Inhe neeche wale refresh-retry se bahar rakhna zaroori hai.

     Pehle aisa nahi tha, aur nateeja ye tha: galat password daalne pe
     client refresh ki koshish karta (jo hai hi nahi), fail hota, aur
     user ko "Session expired. Please sign in again." dikhata — jabki
     koi session tha hi nahi. Server saaf-saaf "Email or password is
     incorrect." bhej raha tha, wo message raaste mein hi gum ho jaata
     tha. Isi tarah account lock hone ka message (423) bhi kabhi nahi
     pahunchta tha. */
  const isAuthEntry =
    path.startsWith("/api/admin/auth/login") ||
    path.startsWith("/api/admin/auth/refresh");

  if (res.status === 401 && retry && !isAuthEntry) {
    // Token expire hua hoga — ek baar refresh karke dobara bhejo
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
      /* JSON nahi tha */
    }

    /* Yahan pahunche matlab jawab API ka likha hua nahi tha — beech ke
       kisi server ne bheja: IIS ka error page, Vercel ka 502, ya proxy
       ka timeout. Un sab mein body HTML hoti hai, JSON nahi.

       Pehle aise mein sirf "Something went wrong." dikhta tha. Jab API
       start hone se pehle hi crash ho gayi (IIS ka "HTTP Error 500.30 —
       ASP.NET Core app failed to start" wala page), to login screen pe
       bas wahi ek line thi — na ye pata chalta ki password galat hai,
       na ye ki API hi band padi hai. Status code ekmatra suraag hai,
       isliye ab wo message mein saath jaata hai. */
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
};

export type Paged<T> = {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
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

  // ---- Orders ----
  orders: (params: { search?: string; status?: string; page?: number }) => {
    const q = new URLSearchParams();
    if (params.search) q.set("search", params.search);
    if (params.status) q.set("status", params.status);
    q.set("page", String(params.page ?? 1));
    q.set("pageSize", "25");
    return call<Paged<AdminOrderSummary>>(`/api/admin/orders?${q}`);
  },

  order: (id: number) => call<Record<string, unknown>>(`/api/admin/orders/${id}`),

  setOrderStatus: (id: number, status: string, note?: string) =>
    call<{ ok: boolean; status: string }>(`/api/admin/orders/${id}/status`, {
      method: "POST",
      body: JSON.stringify({ status, note }),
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
};

export { ApiError };
