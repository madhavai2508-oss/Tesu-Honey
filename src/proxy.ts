import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

/**
 * ─────────────────────────────────────────────────────────────
 *  NAYI SITE ROOT PE
 * ─────────────────────────────────────────────────────────────
 *  Is project mein nayi site `src/app/new/` ke andar rehti hai, par
 *  URL mein `/new` kabhi nahi dikhna chahiye. Isliye har request ko
 *  andar-andar `/new/...` pe bhej dete hain — REWRITE, redirect nahi.
 *
 *    /            →  andar /new
 *    /cart        →  andar /new/cart
 *
 *  Folder ka dhaancha aage chal ke seedha kiya jaa sakta hai (sab
 *  kuch `src/app/new/` se uthaa ke `src/app/` mein). Tab ye file
 *  poori tarah hat jaayegi. Abhi rehne diya hai kyunki wo ek bada
 *  aur risk wala kaam hai, aur is waqt ka maqsad sirf itna tha ki
 *  nayi site apne folder mein alag khadi ho jaaye.
 *
 *  NOTE: Next 16 mein `middleware.ts` ka naam badal ke `proxy.ts` ho
 *  gaya hai (purana naam deprecated hai) — isliye file ka naam yahi hai.
 */
export function proxy(request: NextRequest) {
  /* Yahan ab HOST ki koi shart nahi.
     Purane project mein ek hi app do port pe chalti thi, isliye
     `:4000` dekh kar tay hota tha ki nayi site dikhani hai ya purani.
     Ye folder SIRF nayi site ka hai — jo bhi port ho, jo bhi domain
     ho, root pe nayi site hi khulni chahiye. */
  const { pathname } = request.nextUrl;

  /**
   * `/new/...` is the folder the pages live in, not an address. Every page
   * was reachable twice on the live site (`/our-story` and `/new/our-story`),
   * and Google counts that as duplicate content. In production a visitor or
   * crawler who asks for `/new/...` is sent, permanently (308), to the clean
   * address. Not in development: a browser keeps a permanent redirect for
   * good, and while building locally that has made pages unreachable before.
   *
   * The internal rewrite below does not come back through this function, so
   * `/` -> `/new` (inside) cannot loop with `/new` -> `/` (outside).
   */
  if (pathname === "/new" || pathname.startsWith("/new/")) {
    if (process.env.NODE_ENV === "production") {
      const clean = request.nextUrl.clone();
      clean.pathname = pathname === "/new" ? "/" : pathname.slice("/new".length);
      return NextResponse.redirect(clean, 308);
    }
    return NextResponse.next();
  }

  /**
   * Ye raaste nayi site ka hissa nahi hain — inhe waise hi chalne do.
   *
   * `/cart` pehle is list mein tha, ab NAHI: nayi site ka apna cart
   * page ban chuka hai (`/new/cart`), to port 4000 ka /cart ab wahi
   * kholta hai. Purani site (:3000) apna purana cart hi dikhati
   * rahegi — dono ek doosre ko chhoote nahi.
   *
   * `/checkout` bhi ab nayi site ka apna hai (`/new/checkout`).
   * `order-confirmed` ab nayi site ka apna hai (`/new/order-confirmed`) —
   * pehle purana tha kyunki payment ke baad wala page todna sabse mehnga
   * hota hai, isliye naya wala kabhi fail nahi hota: recap optional hai
   * aur `ref`/`id` na ho to bas kam buttons dikhte hain.
   */
  const SHARED = ["/admin"];
  if (SHARED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = pathname === "/" ? "/new" : `/new${pathname}`;

  /**
   * Ek header bhi bhejte hain.
   *
   * Zaroori kyun: rewrite ANDAR hota hai, browser ka URL nahi badalta.
   * Isliye client pe `usePathname()` "/" hi batata hai, "/new" nahi —
   * aur `StorefrontChrome` (jo pathname dekh ke tay karta hai ki
   * purana header/footer dikhana hai ya nahi) dhoka kha jaata tha:
   * naye hero ke UPAR purana storefront header chhap raha tha.
   *
   * Root layout server pe ye header padh ke shell chhupa deta hai.
   */
  const headers = new Headers(request.headers);
  headers.set("x-dihat-shell", "bare");
  return NextResponse.rewrite(url, { request: { headers } });
}

export const config = {
  /**
   * Ye sab chhod do:
   *   _next/    → framework ki apni files
   *   api/      → route handlers
   *   backend/  → .NET API ka rewrite (dekho next.config.ts)
   *   koi bhi path jisme "." ho → images, fonts, favicon waghera
   */
  matcher: ["/((?!_next/|api/|backend/|.*\\..*).*)"],
};
