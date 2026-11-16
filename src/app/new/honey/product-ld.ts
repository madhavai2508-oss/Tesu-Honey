import type { ApiProduct } from "@/lib/api";
import type { Honey } from "../honeys";
import { ORG_ID, SITE_NAME, abs } from "../seo";

/**
 * Product data for Google (shopping results, price and availability in the
 * listing). One honey is one `ProductGroup` whose three jar sizes are its
 * variants, each with its live price from the server.
 *
 * Honest by construction: the price, struck-through price and in-stock flag
 * come from the same API the cart uses, a size the API does not know is left
 * out, and there is NO rating or review data (none exists, and made-up ratings
 * are penalised). The return policy is the one on /shipping-returns: honey is
 * food, so no change-of-mind returns, while damaged or wrong items are
 * replaced or refunded.
 *
 * Returns null when no size has a price (the API is down): better no product
 * data than a product with no price.
 */
export function honeyProductLd(honey: Honey, pagePath: string, products: ApiProduct[], description: string) {
  const url = abs(pagePath);

  const variants = honey.sizes.flatMap((size) => {
    const p = products.find((x) => x.slug === size.slug);
    if (!p) return [];
    const grams = parseFloat(size.label);
    return [
      {
        "@type": "Product",
        name: `${honey.name} ${size.label}`,
        sku: size.slug,
        size: size.label,
        ...(grams > 0 && { weight: { "@type": "QuantitativeValue", value: grams, unitCode: "GRM" } }),
        image: abs(size.bottle),
        url,
        brand: { "@type": "Brand", name: SITE_NAME },
        offers: {
          "@type": "Offer",
          url,
          price: p.price.toFixed(2),
          priceCurrency: "INR",
          availability: p.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          itemCondition: "https://schema.org/NewCondition",
          seller: { "@id": ORG_ID },
          hasMerchantReturnPolicy: {
            "@type": "MerchantReturnPolicy",
            applicableCountry: "IN",
            returnPolicyCategory: "https://schema.org/MerchantReturnNotPermitted",
            merchantReturnLink: abs("/shipping-returns"),
          },
        },
      },
    ];
  });

  if (variants.length === 0) return null;

  return {
    "@context": "https://schema.org",
    "@type": "ProductGroup",
    "@id": `${url}#product`,
    name: honey.name,
    description,
    url,
    brand: { "@type": "Brand", name: SITE_NAME },
    category: "Honey",
    productGroupID: honey.slug,
    variesBy: ["https://schema.org/size"],
    image: [abs(honey.bottle), abs(honey.box)],
    hasVariant: variants,
  };
}
