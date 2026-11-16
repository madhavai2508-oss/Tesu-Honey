"use client";

import { usePathname } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

/**
 * Storefront ka header aur footer — par admin portal aur /new pe nahi.
 *
 * /admin ka apna alag shell hai (sidebar, admin nav). /new redesign
 * sandbox hai — apni editorial nav banayega, purana gold/Poppins header
 * uske design language se match hi nahi karta.
 *
 * Ye kaam route groups (app/(storefront), app/(admin)) se bhi ho sakta tha,
 * par uske liye maujooda app ki poori structure badalni padti. Pathname dekh
 * lena kaafi hai aur bahut kam risk hai.
 */
export function StorefrontChrome({
  children,
  /**
   * Server se aata hai (root layout). Port 4000 pe `proxy.ts` andar
   * `/new` pe rewrite karta hai par browser ka URL "/" hi rehta hai —
   * to niche wala `usePathname()` check dhoka kha jaata hai. Us case
   * mein layout ye `bare` bhej deta hai.
   */
  bare = false,
}: {
  children: React.ReactNode;
  bare?: boolean;
}) {
  const pathname = usePathname();
  const isBareShell =
    bare || pathname?.startsWith("/admin") || pathname?.startsWith("/new");

  if (isBareShell) {
    return <>{children}</>;
  }

  return (
    <>
      <SiteHeader />
      <main className="flex-1">{children}</main>
      <SiteFooter />
    </>
  );
}
