"use client";

import Script from "next/script";
import { usePathname } from "next/navigation";

/** The Google Tag Manager container. Public by design (it is visible in every page's source). */
const GTM_ID = process.env.NEXT_PUBLIC_GTM_ID ?? "GTM-M3GWBSMJ";

/**
 * Google Tag Manager, the standard snippet from tagmanager.google.com, loaded after the page is interactive.
 * Google Analytics itself is a tag set up INSIDE the container; nothing is measured until the container has one.
 *
 * Not loaded:
 *  - outside a production build, so working on localhost never sends hits to the real analytics;
 *  - on /admin, so staff clicks and admin URLs do not end up in the shop's numbers.
 * Everything else is tracked, including the cart, checkout and order-confirmed pages (the sales funnel).
 */
export function Analytics() {
  const path = usePathname();
  if (process.env.NODE_ENV !== "production" || path.startsWith("/admin")) return null;

  return (
    <>
      <Script id="gtm" strategy="afterInteractive">
        {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);})(window,document,'script','dataLayer','${GTM_ID}');`}
      </Script>
      <noscript>
        <iframe
          src={`https://www.googletagmanager.com/ns.html?id=${GTM_ID}`}
          height="0"
          width="0"
          style={{ display: "none", visibility: "hidden" }}
          title="Google Tag Manager"
        />
      </noscript>
    </>
  );
}
