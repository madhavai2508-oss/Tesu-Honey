"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import {
  BarChart3,
  Gift,
  LayoutDashboard,
  LogOut,
  Newspaper,
  Package,
  Receipt,
  Settings,
  Ticket,
  type LucideIcon,
} from "lucide-react";

import {
  adminAuth,
  AUTH_UNKNOWN,
  getAuthServerSnapshot,
  getAuthSnapshot,
  subscribeToAuth,
} from "@/lib/admin-api";
import { cn } from "@/lib/utils";

type NavItem = {
  href: string;
  label: string;
  icon: LucideIcon;
  exact?: boolean;
  manageOnly?: boolean;
};

/* Every item carries its own icon. A text-only nav has to be read each
   time; icon plus label makes the position memorable. Never an icon on
   its own — the label always stays with it. */
const NAV: NavItem[] = [
  { href: "/admin", label: "Dashboard", icon: LayoutDashboard, exact: true },
  { href: "/admin/orders", label: "Orders", icon: Receipt },
  /* Corporate gifting inbox — only while NEXT_PUBLIC_ADMIN_GIFTING_LEADS=1.
     The env var is read right here, not imported, so the build inlines it
     and drops this entry entirely when the flag is off. */
  ...(process.env.NEXT_PUBLIC_ADMIN_GIFTING_LEADS === "1"
    ? [{ href: "/admin/gifting-leads", label: "Gifting leads", icon: Gift }]
    : []),
  { href: "/admin/products", label: "Products", icon: Package },
  { href: "/admin/coupons", label: "Coupons", icon: Ticket },
  { href: "/admin/blog", label: "Blog", icon: Newspaper },
  { href: "/admin/analytics", label: "Analytics", icon: BarChart3 },
  { href: "/admin/settings", label: "Settings", icon: Settings, manageOnly: true },
];

/**
 * Admin portal ka shell — sidebar + content.
 *
 * The guard here is for the UI only: anyone without a token is sent to the
 * login page so they never meet an empty screen. The REAL protection sits on
 * the API — every /api/admin/* endpoint demands a JWT and checks the role. A
 * client-side guard is trivial to bypass, so nothing is ever trusted to it.
 */
export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  const isLoginPage = pathname === "/admin/login";

  /*
     Token React ke bahar (localStorage) rehta hai. useSyncExternalStore usse
     surakshit padhta hai: server pe khaali, client pe asli — aur hydration
     React khud sambhalta hai. Isse effect mein setState nahi karna padta.
  */
  const token = useSyncExternalStore(
    subscribeToAuth,
    getAuthSnapshot,
    getAuthServerSnapshot,
  );

  /*
     Pehle render pe token ka jawab "pata nahi" hota hai, "nahi hai" nahi.

     Ye farq zaroori hai. Hydration ka pehla render SERVER wala snapshot
     use karta hai — wahan localStorage hai hi nahi. React uske baad asli
     value padh ke dobara render karta hai, par is component ka effect
     UTNI DER MEIN ek baar chal chuka hota hai. Agar wo effect "khaali
     token" ko "logged out" samajh le, to har poora page load — naya tab,
     F5, ya seedha URL — logged-in admin ko bhi login page pe phenk deta
     hai. Print-bill naye tab mein khulta hai, isliye wahan ye rozana
     dikhta tha.

     Ab guard tab tak kuch nahi karta jab tak jawab pata na ho.
  */
  const known = token !== AUTH_UNKNOWN;
  const signedIn = known && token.length > 0;

  useEffect(() => {
    // A redirect only — no setState
    if (known && !isLoginPage && !signedIn) router.replace("/admin/login");
  }, [known, isLoginPage, signedIn, router]);

  if (isLoginPage) return <>{children}</>;

  // Show nothing until the token arrives — otherwise the admin's data
  // flashes on screen for an instant before the redirect to login
  if (!signedIn) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[var(--ad-canvas)]">
        <p className="ad-meta">Loading…</p>
      </div>
    );
  }

  const user = adminAuth.user;
  const canManage = adminAuth.can("manage");
  const items = NAV.filter((item) => !item.manageOnly || canManage);
  const isActive = (item: NavItem) =>
    item.exact ? pathname === item.href : pathname.startsWith(item.href);

  return (
    <div className="flex min-h-screen bg-[var(--ad-canvas)]">
      {/* ─── Sidebar ─────────────────────────────────────────────
          `sticky top-0 h-screen` because the nav has to stay on screen
          while a long list of orders is scrolled. It used to travel up
          with the page. */}
      <aside className="sticky top-0 hidden h-screen w-[244px] shrink-0 flex-col border-r border-[var(--ad-line)] bg-[var(--ad-surface)] md:flex">
        <div className="px-5 pt-6 pb-5">
          <Link href="/admin" className="block leading-none">
            <span className="ad-title text-[1.294rem]">Dihat</span>
          </Link>
          <p className="ad-label mt-2">Admin</p>
        </div>

        <nav className="flex flex-1 flex-col gap-0.5 px-3">
          {items.map((item) => {
            const active = isActive(item);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "flex items-center gap-2.5 rounded-[var(--ad-radius-sm)] px-3 py-2.5 text-[length:var(--ad-fs-base)] transition-colors duration-150",
                  active
                    ? "bg-brand-light font-medium text-ink"
                    : "text-[var(--ad-ink-muted)] hover:bg-[var(--ad-hover)] hover:text-ink",
                )}
              >
                <Icon
                  size={17}
                  strokeWidth={active ? 2 : 1.75}
                  aria-hidden="true"
                  className="shrink-0"
                />
                {item.label}
              </Link>
            );
          })}
        </nav>

        {/* Sign out is kept clear of the nav — an exit action should not
            sit where it can be clicked by accident */}
        <div className="border-t border-[var(--ad-line)] p-3">
          <div className="flex items-center gap-2.5 px-2 py-1.5">
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-brand-light text-[length:var(--ad-fs-sm)] font-semibold text-ink"
            >
              {(user?.name ?? "?").slice(0, 1).toUpperCase()}
            </span>
            <span className="min-w-0">
              <span className="block truncate text-[length:var(--ad-fs-md)] font-medium">
                {user?.name ?? "—"}
              </span>
              <span className="ad-meta block truncate text-[length:var(--ad-fs-sm)]">
                {user?.role}
              </span>
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              adminAuth.clear();
              router.replace("/admin/login");
            }}
            className="mt-1 flex w-full items-center gap-2.5 rounded-[var(--ad-radius-sm)] px-2 py-2 text-[length:var(--ad-fs-md)] text-[var(--ad-ink-muted)] transition-colors duration-150 hover:bg-[var(--ad-hover)] hover:text-ink"
          >
            <LogOut size={16} strokeWidth={1.75} aria-hidden="true" />
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* ─── Mobile nav ─────────────────────────────────────── */}
        <div className="sticky top-0 z-20 border-b border-[var(--ad-line)] bg-[var(--ad-surface)] md:hidden">
          <div className="flex items-center justify-between px-4 pt-3">
            <span className="ad-title text-[1.176rem]">Dihat</span>
            <button
              type="button"
              onClick={() => {
                adminAuth.clear();
                router.replace("/admin/login");
              }}
              aria-label="Sign out"
              className="flex size-9 items-center justify-center rounded-[var(--ad-radius-sm)] text-[var(--ad-ink-muted)] hover:bg-[var(--ad-hover)]"
            >
              <LogOut size={17} strokeWidth={1.75} aria-hidden="true" />
            </button>
          </div>

          <div className="flex gap-1 overflow-x-auto px-3 pb-2.5 pt-2">
            {items.map((item) => {
              const active = isActive(item);
              const Icon = item.icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    /* min-h-11 = a 44px touch target */
                    "flex min-h-11 items-center gap-2 whitespace-nowrap rounded-[var(--ad-radius-sm)] px-3 text-[length:var(--ad-fs-md)]",
                    active
                      ? "bg-brand-light font-medium text-ink"
                      : "text-[var(--ad-ink-muted)]",
                  )}
                >
                  <Icon size={16} strokeWidth={1.75} aria-hidden="true" />
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>

        {/* Wide enough for the order book, which now runs to nine columns
            plus a row of actions, and no wider — past this a customer's name
            and their total end up half a screen apart. */}
        <main className="mx-auto w-full min-w-0 max-w-[1560px] flex-1 px-5 py-6 md:px-8 md:py-9">
          {children}
        </main>
      </div>
    </div>
  );
}
