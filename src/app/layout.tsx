import type { Metadata } from "next";
import { headers } from "next/headers";
import { Poppins } from "next/font/google";
import "./globals.css";
import { brand } from "@/content/site";
import { Analytics } from "@/components/analytics";
import { StorefrontChrome } from "@/components/storefront-chrome";
import { CartProvider } from "@/lib/cart-store";

/**
 * Poori site pe sirf ek font: Poppins.
 * Weights wahi 4 jo Hester load karta hai — 300 / 400 / 500 / 700.
 */
const poppins = Poppins({
  variable: "--font-poppins",
  subsets: ["latin"],
  weight: ["300", "400", "500", "700"],
  display: "swap",
  // Only the admin and the old storefront set text in Poppins; the shop does not.
  // Four font files were being preloaded on every shop page for nothing.
  preload: false,
});

/**
 * Site-wide defaults. Pages add their own title/description; the title
 * template adds " | Dihat" to every page title that is a plain string, so
 * a page writes "FAQ", never "FAQ — Dihat" (that printed "FAQ — Dihat —
 * Dihat" in search results). The home page opts out with `title.absolute`.
 *
 * Open Graph and Twitter are what WhatsApp, Facebook, LinkedIn and X show
 * when a link is shared; a page without its own image uses the default one.
 * Set GOOGLE_SITE_VERIFICATION (and BING_SITE_VERIFICATION for Bing Webmaster Tools)
 * in Vercel to the code the tool gives you, and the verification tag appears with
 * no code change.
 */
export const metadata: Metadata = {
  metadataBase: new URL(brand.url),
  applicationName: brand.name,
  title: {
    default: "Dihat Honey — Pure Natural Honey from Rural India",
    template: `%s | ${brand.name}`,
  },
  description: brand.description,
  openGraph: {
    type: "website",
    siteName: brand.name,
    locale: "en_IN",
    images: [{ url: "/images/og/default.jpg", width: 1200, height: 630, alt: "Dihat honey jars: Tulsi, Acacia, Multifloral and Barseem" }],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/images/og/default.jpg"],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  ...((process.env.GOOGLE_SITE_VERIFICATION || process.env.BING_SITE_VERIFICATION) && {
    verification: {
      ...(process.env.GOOGLE_SITE_VERIFICATION && { google: process.env.GOOGLE_SITE_VERIFICATION }),
      ...(process.env.BING_SITE_VERIFICATION && { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION } }),
    },
  }),
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  /**
   * Port 4000 pe `proxy.ts` andar-andar `/new` pe rewrite karta hai aur
   * saath mein ye header bhejta hai. Browser ka URL "/" hi rehta hai,
   * isliye client-side `usePathname()` se pata NAHI chalta — aur uske
   * bina naye hero ke upar purana storefront header chhap jaata tha.
   * Server pe header padhna hi sahi tareeka hai.
   */
  const bareShell = (await headers()).get("x-dihat-shell") === "bare";

  return (
    <html lang="en-IN" className={`${poppins.variable} h-full antialiased`}>
      {/*
        suppressHydrationWarning sirf <body> pe.

        Grammarly jaise browser extensions React ke hydrate hone se PEHLE
        body mein apne attributes daal dete hain — `data-gr-ext-installed`,
        `data-new-gr-c-s-check-loaded`. Server ke HTML mein wo hote nahi,
        to React ise mismatch maan kar console error deta hai.

        Ye humare code ki galti nahi hai aur na hi hum ise rok sakte hain
        (user ke browser ka extension hai). Isliye React ko keh dete hain ki
        is ek element ke attributes pe DOM ko hi sach maano.

        DHYAN DO: ye sirf ISI element ke attributes/text tak hai — ek level
        gehra. Andar ke components mein asli hydration bug aayega to wo abhi
        bhi pakda jaayega. Ye poora warning band nahi karta.
      */}
      <body className="flex min-h-full flex-col" suppressHydrationWarning>
        <Analytics />
        <CartProvider>
          {/* Header/footer sirf dukaan pe — /admin aur nayi site apna
              shell khud rakhte hain */}
          <StorefrontChrome bare={bareShell}>{children}</StorefrontChrome>
        </CartProvider>
      </body>
    </html>
  );
}
