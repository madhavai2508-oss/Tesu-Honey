import localFont from "next/font/local";
import { Fraunces, Cormorant_Garamond, Inter } from "next/font/google";

/**
 * ─────────────────────────────────────────────────────────────
 *  /new KE FONTS — poori site se ALAG
 * ─────────────────────────────────────────────────────────────
 *  Poori site (`layout.tsx`) Poppins use karti hai. /new redesign
 *  sandbox hai, isliye apne fonts yahin load karta hai — root layout
 *  ko haath nahi lagaya.
 *
 *  Fraunces — headline/statement ke liye. Sirf ye. Body ya UI text
 *  mein KABHI nahi — Fraunces body text ke liye bana hi nahi hai,
 *  aur brief ka apna niyam yahi hai.
 *
 *  General Sans — sab kuch aur: nav, price, button, label.
 *  Google Fonts pe nahi hai (Fontshare/Indian Type Foundry font), isliye
 *  `next/font/local` se self-host kiya — woff2 files `src/fonts/` mein.
 *  ITF Free Font License: commercial use + self-hosting explicitly allowed,
 *  attribution ki zaroorat nahi. Sirf font files resell/redistribute karna
 *  mana hai, jo hum nahi kar rahe.
 * ─────────────────────────────────────────────────────────────
 */

export const fraunces = Fraunces({
  subsets: ["latin"],
  axes: ["opsz", "SOFT", "WONK"],
  // Variable axes (SOFT/WONK) sirf weight:"variable" ke saath load hote hain —
  // font-preview specimen banate waqt ye galti pakdi thi (fixed weight +
  // axes ek saath rakhne pe Turbopack font-loader level pe reject karta hai).
  weight: "variable",
  style: ["normal", "italic"],
  variable: "--font-fraunces",
  display: "swap",
  // No component uses Fraunces any more (the display face is Cormorant), but it was still
  // preloaded on every page: 270 KB of font competing with the page on a slow phone.
  // It still loads if some text ever asks for it.
  preload: false,
});

export const generalSans = localFont({
  src: [
    {
      path: "../../fonts/general-sans/GeneralSans-Regular.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../../fonts/general-sans/GeneralSans-Medium.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../../fonts/general-sans/GeneralSans-SemiBold.woff2",
      weight: "600",
      style: "normal",
    },
  ],
  variable: "--font-general-sans",
  display: "swap",
  // The shop text no longer uses it (theme.css points --dn-font-body at Inter). Only the tax
  // invoice and the admin panel still do, so it must not be preloaded on every shop page.
  preload: false,
});

/** Root className mein daalne ke liye — dono variable ek saath */
/**
 * Cormorant Garamond — classical editorial serif.
 *
 * NOTE: brand ka tay hua display font Fraunces hai (dekho upar). Ye
 * font landing page ke liye ALAG se add kiya hai kyunki reference
 * screenshot ki typography classical Garamond-family hai, aur brief
 * mein saaf likha tha ki screenshot hi source of truth hai. Fraunces
 * hata nahi hai — `--font-fraunces` abhi bhi maujood hai, isliye
 * wapas Fraunces pe jaana ek line ka kaam hai (landing ke tokens
 * `--dn-font-display` ko badal do).
 *
 * Italic zaroori hai — headline ki doosri line ("rural india") asli
 * italic hai, CSS skew se banaya hua nakli italic nahi.
 */
export const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

/**
 * Inter — the shop's text font (product cards, cart, checkout, orders).
 *
 * The brand serif (Cormorant) is a display face: set small it has old-style
 * figures and hairline strokes, which is hard on prices, quantities and
 * form fields. Inter is a standard, highly legible UI sans with proper
 * lining and tabular figures.
 *
 * `latin-ext` is NOT optional: the rupee sign (U+20B9) lives in that
 * subset, and without it every price would fall back to a system glyph.
 */
export const inter = Inter({
  subsets: ["latin", "latin-ext"],
  variable: "--font-inter",
  display: "swap",
});

export const newFontVars = `${fraunces.variable} ${generalSans.variable} ${cormorant.variable} ${inter.variable}`;

/**
 * Fraunces ke "wonk" axis ko chalu karne ke liye.
 *
 * Axis register karna sirf use AVAILABLE karta hai — asli value set karne
 * ke liye element pe `font-variation-settings` seedha lagani padti hai.
 * Yahi cheez font-preview specimen mein pehle miss ho gayi thi.
 */
export const wonkHeadline = { fontVariationSettings: '"WONK" 1, "opsz" 144, "SOFT" 0' };
export const softHeadline = { fontVariationSettings: '"SOFT" 60, "WONK" 0, "opsz" 144' };
