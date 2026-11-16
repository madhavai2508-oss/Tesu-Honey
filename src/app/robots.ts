import type { MetadataRoute } from "next";

/**
 * robots.txt
 *
 * Ab tak koi thi hi nahi, aur jab tak poori site `noindex` thi tab tak
 * uski zaroorat bhi nahi thi. Ab dukaan khuli hai, to do baatein saaf
 * likhni chahiye: kya dekha jaa sakta hai, aur kya nahi.
 *
 * Jo mana hai wo teen hain, aur teenon ki wajah alag hai:
 *
 *   /admin      staff ka darwaza. Search result mein aana hi nahi
 *               chahiye — na login page, na uske andar ka kuch.
 *   /orders     kisi ke apne order. Crawler ko sirf sign-in dikhega,
 *               par us page ko index karne ka koi matlab hi nahi.
 *   /checkout   ek adha-bhara form. Uska koi content nahi hai jise
 *               koi dhoondh raha ho, aur uske URL search mein aana
 *               grahak ko bhatka deta hai.
 *   /backend    .NET API ka rewrite. Ye HTML hai hi nahi.
 *   /api        form ke POST endpoints (address suggest, gifting lead).
 *   /order-confirmed  thank-you page: ek grahak ka apna order, index ka matlab nahi.
 *
 * `Disallow` koi taala nahi hai — ye sirf sharif crawler ko bata deta
 * hai ki yahan mat aao. Asli suraksha token pe hai, robots.txt pe
 * kabhi nahi.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/admin", "/orders", "/checkout", "/cart", "/order-confirmed", "/backend", "/api/"],
    },
    sitemap: "https://dihat.in/sitemap.xml",
  };
}
