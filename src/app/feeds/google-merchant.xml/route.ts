import { api, type ApiProduct } from "@/lib/api";
import { honeys } from "@/app/new/honeys";
import { honeyPages } from "@/app/new/honey/honey-content";
import { abs } from "@/app/new/seo";

/**
 * Product feed for Google Merchant Center: free listings in Google Shopping.
 *
 *   https://dihat.in/feeds/google-merchant.xml
 *
 * Add this URL in Merchant Center (Products -> Feeds -> a scheduled fetch,
 * daily). One <item> per jar size, grouped by honey (`item_group_id`), with the
 * live price and stock from the same API the shop uses.
 *
 * Decisions worth knowing:
 *  - `price` is the SELLING price. The struck-through price is not sent as the
 *    regular price with a `sale_price`: Google checks that a "was" price was
 *    really charged before, and a wrong one can get the whole feed suspended.
 *  - `identifier_exists` is "no": no barcode (GTIN) is known. If the jars carry
 *    barcodes, add `<g:gtin>` for each: it improves matching and ranking.
 *  - Shipping and returns are set in the Merchant Center account (the delivery
 *    charge depends on the number of jars, which a feed cannot express), not here.
 *  - 4947 is Google's own category id for
 *    "Food, Beverages & Tobacco > Food Items > Condiments & Sauces > Honey".
 *  - If the API cannot be reached the feed answers 503, NOT an empty 200: an
 *    empty feed would make Merchant Center take every product down.
 *  - `noindex`: the feed is for Google Merchant, not a page to show in search.
 */
export const dynamic = "force-dynamic";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export async function GET() {
  let products: ApiProduct[];
  try {
    products = await api.products();
  } catch {
    return new Response("Product catalogue unavailable", { status: 503, headers: { "Retry-After": "900" } });
  }

  const items = honeys.flatMap((honey) =>
    honey.sizes.flatMap((size) => {
      const p = products.find((x) => x.slug === size.slug);
      if (!p) return [];
      const content = honeyPages[honey.slug];
      const grams = parseFloat(size.label);
      const description =
        `${honey.name} (${size.label}). ${content.taste}. ${content.intro[0]} ` +
        `Pure natural single-origin honey from Dihat's own apiaries in rural India, packed in a glass jar. ` +
        `No added sugar, syrup, colour or flavour.`;

      return [
        `    <item>
      <g:id>${esc(size.slug)}</g:id>
      <g:item_group_id>${esc(honey.slug)}</g:item_group_id>
      <title>${esc(`Dihat ${honey.name} ${size.label}`)}</title>
      <description>${esc(description)}</description>
      <link>${esc(abs(`/honey/${honey.slug}`))}</link>
      <g:image_link>${esc(abs(`/images/shopping/${size.slug}.jpg`))}</g:image_link>
      <g:availability>${p.inStock ? "in_stock" : "out_of_stock"}</g:availability>
      <g:price>${p.price.toFixed(2)} INR</g:price>
      <g:brand>Dihat</g:brand>
      <g:condition>new</g:condition>
      <g:identifier_exists>no</g:identifier_exists>
      <g:google_product_category>4947</g:google_product_category>
      <g:product_type>${esc(`Honey > ${honey.name}`)}</g:product_type>
      <g:size>${esc(size.label)}</g:size>${grams > 0 ? `\n      <g:product_weight>${grams} g</g:product_weight>` : ""}
    </item>`,
      ];
    }),
  );

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0">
  <channel>
    <title>Dihat Honey</title>
    <link>${abs("/")}</link>
    <description>Pure natural single-origin honey from rural India</description>
${items.join("\n")}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, s-maxage=900, stale-while-revalidate=3600",
      "X-Robots-Tag": "noindex",
    },
  });
}
