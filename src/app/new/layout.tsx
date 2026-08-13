import type { Metadata } from "next";
import "./theme.css";
import { newFontVars } from "./fonts";

/**
 * /new ka apna chhota "root" — asli root layout (`<html>`/`<body>`) ko
 * haath nahi lagaya, bas apne fonts aur design tokens is subtree mein
 * daal diye. `StorefrontChrome` isko pehle se hi bypass karta hai
 * (dekho `storefront-chrome.tsx`), isliye purana header/footer yahan
 * nahi aata — is layout ki apni nav aur footer honge.
 */
export const metadata: Metadata = {
  title: "Dihat — Rooted in Rural India",
  // Redesign abhi sandbox mein hai — search engines mein nahi aana chahiye
  robots: { index: false, follow: false },
};

export default function NewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`dihat-new ${newFontVars} min-h-screen`}>{children}</div>
  );
}
