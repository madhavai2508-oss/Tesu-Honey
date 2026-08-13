"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";

import {
  adminAuth,
  getAuthServerSnapshot,
  getAuthSnapshot,
  subscribeToAuth,
} from "@/lib/admin-api";
import { cn } from "@/lib/utils";

const NAV = [
  { href: "/admin", label: "Dashboard", exact: true },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/settings", label: "Settings", manageOnly: true },
];

/**
 * Admin portal ka shell — sidebar + content.
 *
 * Yahan ka auth guard sirf UI ke liye hai: bina token wale ko login pe bhej
 * deta hai taaki khaali screen na dikhe. ASLI suraksha API pe hai — har
 * /api/admin/* endpoint JWT maangta hai aur role check karta hai. Client ka
 * guard bypass karna aasan hai, isliye uspe kabhi bharosa nahi kiya.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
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

  const signedIn = token.length > 0;

  useEffect(() => {
    // Sirf redirect — koi setState nahi
    if (!isLoginPage && !signedIn) router.replace("/admin/login");
  }, [isLoginPage, signedIn, router]);

  if (isLoginPage) return <>{children}</>;

  // Token aane tak kuch mat dikhao — warna admin ka data ek pal ke liye
  // flash karke login pe redirect hota hai
  if (!signedIn) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <p className="text-body-sm opacity-50">Loading…</p>
      </div>
    );
  }

  const user = adminAuth.user;
  const canManage = adminAuth.can("manage");

  return (
    <div className="flex min-h-screen bg-brand-tint">
      {/* ---- Sidebar ---- */}
      <aside className="hidden w-60 shrink-0 flex-col border-r border-black/10 bg-paper md:flex">
        <div className="border-b border-black/10 px-6 py-5">
          <Link href="/admin" className="text-h4">
            Dihat
          </Link>
          <p className="mt-0.5 text-body-sm opacity-50">Admin</p>
        </div>

        <nav className="flex-1 p-3">
          {NAV.filter((item) => !item.manageOnly || canManage).map((item) => {
            const active = item.exact
              ? pathname === item.href
              : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "block rounded-[6.8px] px-4 py-2.5 text-body-sm transition-colors",
                  active ? "bg-brand-light text-ink" : "hover:bg-black/5",
                )}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-black/10 px-6 py-4">
          <p className="truncate text-body-sm">{user?.name ?? "—"}</p>
          <p className="truncate text-body-sm opacity-50">{user?.role}</p>
          <button
            type="button"
            onClick={() => {
              adminAuth.clear();
              router.replace("/admin/login");
            }}
            className="mt-3 text-body-sm underline underline-offset-4 opacity-60 hover:opacity-100"
          >
            Sign out
          </button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        {/* ---- Mobile nav ---- */}
        <div className="flex gap-1 overflow-x-auto border-b border-black/10 bg-paper px-3 py-2 md:hidden">
          {NAV.filter((item) => !item.manageOnly || canManage).map((item) => (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "whitespace-nowrap rounded-[6.8px] px-3 py-2 text-body-sm",
                (item.exact ? pathname === item.href : pathname.startsWith(item.href))
                  ? "bg-brand-light"
                  : "opacity-60",
              )}
            >
              {item.label}
            </Link>
          ))}
        </div>

        <main className="min-w-0 flex-1 p-5 md:p-8">{children}</main>
      </div>
    </div>
  );
}
