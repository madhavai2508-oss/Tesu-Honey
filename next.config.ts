import type { NextConfig } from "next";

/**
 * Backend ka asli URL. Server-side fetch iska seedha istemaal karta hai.
 * Vercel pe NEXT_PUBLIC_API_URL set hona chahiye; local pe .env.local se aata hai.
 *
 * FALLBACK DO HISSON MEIN KYUN BAATA:
 *
 * Pehle yahan sirf `?? "http://localhost:5219"` tha. Us project pe Vercel
 * mein NEXT_PUBLIC_API_URL set NAHI tha, to LIVE build ka /backend rewrite
 * localhost pe jaa raha tha. Vercel private IP pe proxy karne se mana kar
 * deta hai — jawab aata tha `404` + header `X-Vercel-Error:
 * DNS_HOSTNAME_RESOLVED_PRIVATE`, jo JSON nahi hota, isliye admin login pe
 * bas "Something went wrong." dikhta tha.
 *
 * Ab production build ka default asli API hai. Env var abhi bhi sabse upar
 * hai — set karoge to wahi chalega. Local dev jaisa tha waisa hi.
 */
const API_ORIGIN =
  process.env.NEXT_PUBLIC_API_URL ??
  (process.env.NODE_ENV === "production"
    ? "https://tesu-api.indusanalytics.co.in"
    : "http://localhost:5219");

const nextConfig: NextConfig = {
  /**
   * Build output ka folder.
   *
   * Do dev server ek saath chalane ke liye zaroori hai: purani LIVE
   * site port 3000 pe, aur nayi site port 4000 pe. Dono ek hi project
   * se chalte hain, par agar dono `.next` use karein to ek doosre ki
   * build files pe likhte rehte hain aur dono tootne lagte hain.
   *
   * 4000 wala server `NEXT_DIST_DIR=.next-4000` ke saath chalta hai.
   * Kuch set na ho to normal `.next` — yaani purana behaviour waisa hi.
   */
  distDir: process.env.NEXT_DIST_DIR || ".next",

  /**
   * Browser se aane wali API calls apni hi site ke through jaati hain.
   *
   * Pehle browser seedha tesu-api.indusanalytics.co.in ko call karta tha, aur
   * uske liye API ki CORS list mein har domain likhna padta tha. tesuhoney.com
   * us list mein nahi tha — isliye LIVE site pe cart aur checkout block ho rahe
   * the (shop page chalta tha kyunki wo server pe render hota hai, jahan CORS
   * lagta hi nahi).
   *
   * Ab browser `/backend/...` maangta hai, jo isi domain pe hai — same-origin,
   * to CORS ka sawaal hi khatam. Naya domain add karne pe API pe kuch badalna
   * nahi padega.
   *
   * Bonus: API ka URL browser ke bundle mein nahi jaata.
   */
  async rewrites() {
    return [
      {
        source: "/backend/:path*",
        destination: `${API_ORIGIN}/:path*`,
      },
    ];
  },

  /**
   * The old recipes page was never part of the new site (it had one "TODO" recipe), so `/recipes`
   * was a 404. Recipes are blog posts now. Temporary on purpose (307): a browser keeps a permanent
   * redirect for good, and this address may get its own page later.
   */
  async redirects() {
    return [
      { source: "/recipes", destination: "/blog", permanent: false },
      { source: "/recipes/:slug*", destination: "/blog", permanent: false },
    ];
  },
};

export default nextConfig;
