import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";

import { api, safeRead, type ApiBundle, type CheckoutFormConfig } from "@/lib/api";
import { Nav } from "../components/Nav";
import { SiteFooter } from "../components/footer/SiteFooter";
import { HoneyGiftSection } from "../components/honeys/HoneyGiftSection";
import { GiftCollectionsSection } from "../components/gifts/GiftCollectionsSection";
import { HashScroller } from "../components/nav/HashScroller";
import { availableGiftSizes } from "../gift-collections";
import { social } from "../seo";

/**
 * SHOP: /shop
 *
 * The one place to buy: every honey jar in every size, and the gift packs. The home page and the
 * honey pages tell you about the honeys; this page sells them. Prices, stock and shipping come from
 * the server (a failed read shows the page without prices, never a wrong one), exactly as the home
 * page did before the shop moved here.
 */
export const metadata: Metadata = {
  title: "Shop: Buy Pure Honey Online",
  description:
    "Buy Dihat honey online: Tulsi, Acacia, Multifloral and Barseem in 125 g, 225 g and 400 g glass jars, plus gift packs. Packed at our own apiaries and delivered across India.",
  alternates: { canonical: "https://dihat.in/shop" },
  ...social("/shop", "default", "Buy Dihat honey online"),
};

export default async function ShopPage() {
  const products = await safeRead(api.products(), [], "Shop prices");
  const prices = products.map((p) => ({
    slug: p.slug,
    price: p.price,
    size: p.size,
    compareAt: p.compareAtPrice,
  }));

  const checkoutConfig = await safeRead<CheckoutFormConfig | null>(api.checkoutForm(), null, "Shipping rates");
  const shippingSlabs = checkoutConfig?.shipping.slabs ?? [];

  const giftSizes = availableGiftSizes(await safeRead<ApiBundle[] | null>(api.bundles(), null, "Gift boxes"));

  return (
    <>
      <Nav />
      <HashScroller />
      <main>
        <header className="dn-shop sx-shophead">
          <div className="sx-catalog-wrap sx-shophead-grid">
            <div className="sx-shophead-copy">
            <p className="sx-shophead-eyebrow">Shop</p>
            <h1 className="sx-title sx-shophead-title">Pure honey, packed in glass.</h1>
            <p className="sx-shophead-sub">
              Choose a honey and a jar size, add it to your cart, and we deliver across India.
              Every jar comes from our own apiaries and nothing is added.
            </p>
            <nav className="sx-shophead-nav" aria-label="On this page">
              <a href="#shop-honeys">Honey jars</a>
              <a href="#gift-packs">Gift packs</a>
              <Link href="/gifting/corporate">Corporate gifting</Link>
              <Link href="/shipping-returns">Shipping and returns</Link>
            </nav>
            </div>

            {/* The four jars, standing on the page: one picture for the right-hand side. */}
            <div className="sx-shophead-art">
              <Image
                src="/images/gifting/diwali/four-jars-cutout.webp"
                alt="Dihat Tulsi, Multiflora, Berseem and Acacia honey, four 400 g jars side by side"
                width={1200}
                height={640}
                priority
                sizes="(min-width: 900px) 52vw, 100vw"
              />
            </div>
          </div>
        </header>

        <HoneyGiftSection
          id="shop-honeys"
          title="Honey jars"
          subtitle="Four single-origin honeys, each in three jar sizes. The bigger the jar, the less you pay per 100 g."
          prices={prices}
          shippingSlabs={shippingSlabs}
        />
        <GiftCollectionsSection prices={prices} availableSizes={giftSizes} />
      </main>
      <SiteFooter />
    </>
  );
}
