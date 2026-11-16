import type { Metadata } from "next";

import { newFontVars } from "@/app/new/fonts";

import "./admin.css";
import { AdminShell } from "./admin-shell";

/**
 * Admin ka server layout — sirf do kaam karta hai:
 *
 *   1. It loads the brand fonts into this subtree (General Sans for the
 *      UI, Fraunces for page titles). `next/font` can only be called from
 *      a server component, which is why the guard and the sidebar live
 *      separately in `admin-shell.tsx`.
 *
 *   2. It applies the `.dihat-admin` class, inside which the type and
 *      density tokens from `admin.css` take effect. Outside that class the
 *      storefront is completely untouched.
 *
 * No colour changes here — the gold accent and the surfaces are the same
 * globals.css tokens as before.
 */
export const metadata: Metadata = {
  title: "Dihat Admin",
  // The admin portal must never turn up in search results
  robots: { index: false, follow: false },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`dihat-admin ${newFontVars}`}>
      <AdminShell>{children}</AdminShell>
    </div>
  );
}
