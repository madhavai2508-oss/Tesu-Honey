import type { Metadata } from "next";
import { Poppins } from "next/font/google";
import "./globals.css";
import { brand } from "@/content/site";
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
});

export const metadata: Metadata = {
  metadataBase: new URL(brand.url),
  title: {
    default: brand.title,
    template: `%s — ${brand.name}`,
  },
  description: brand.description,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${poppins.variable} h-full antialiased`}>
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
        <CartProvider>
          {/* Header/footer sirf dukaan pe — /admin apna shell khud rakhta hai */}
          <StorefrontChrome>{children}</StorefrontChrome>
        </CartProvider>
      </body>
    </html>
  );
}
