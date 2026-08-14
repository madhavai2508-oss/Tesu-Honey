import type { NextConfig } from "next";

/**
 * Backend ka asli URL. Server-side fetch iska seedha istemaal karta hai.
 * Vercel pe NEXT_PUBLIC_API_URL set hai; local pe .env.local se aata hai.
 */
const API_ORIGIN = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5219";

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
};

export default nextConfig;
