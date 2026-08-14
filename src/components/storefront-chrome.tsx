"use client";

import { usePathname } from "next/navigation";

import { SiteHeader } from "@/components/site-header";
import { SiteFooter } from "@/components/site-footer";

/**
 * Storefront ka header aur footer — par admin portal pe nahi.
 *
 * /admin ka apna alag shell hai (sidebar, admin nav).
 *
 * Ye kaam route groups (app/(storefront), app/(admin)) se bhi ho sakta tha,
 * par uske liye maujooda app ki poori structure badalni padti. Pathname dekh
 * lena kaafi hai aur bahut kam risk hai.
 *
 * Pehle yahan ek `/new` check bhi tha aur ek `bare` prop, jo redesign
 * sandbox ke liye tha — wo route ab is project mein nahi hai (nayi site
 * apne alag folder mein chali gayi), isliye dono hata diye.
 */
export function StorefrontChrome({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  if (pathname?.startsWith("/admin")) {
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
