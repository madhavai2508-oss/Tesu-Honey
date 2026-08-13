import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Nav } from "../../components/Nav";
import { Footer } from "../../components/Footer";
import { Reveal } from "../../components/Reveal";
import { BuyRow } from "../../components/BuyRow";
import { ProductCompare } from "@/components/product-compare";
import { TrackProductView } from "@/components/track-product-view";
import { formatPrice } from "@/content/products";
import { shopCopy } from "@/content/site";
import { api, ApiError } from "@/lib/api";
import { varieties } from "../../varieties";

type Params = { params: Promise<{ slug: string }> };

/**
 * `/new` ka product page — `/shop/[slug]` ki NAQAL nahi, uske DATA/LOGIC
 * ka reuse hai.
 *
 * Price, stock, description — sab REAL backend se (`api.product`), wahi
 * jo live product page use karta hai. Sirf DIKHNE wala hissa alag hai:
 * accent panel, botanical motif, Fraunces typography — jo `varieties.ts`
 * (local, sirf design ke liye) se aata hai.
 *
 * Slider (`ProductCompare`) aur cart logic (`BuyRow` ke andar `useCart`)
 * seedhe reuse kiye hain, dobara nahi likhe — wo already sahi hain.
 */
export async function generateStaticParams() {
  try {
    const products = await api.products();
    return products.map((p) => ({ slug: p.slug }));
  } catch {
    return [];
  }
}

async function findProduct(slug: string) {
  try {
    return await api.product(slug);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const product = await findProduct(slug);
  if (!product) return {};
  return {
    title: `${product.name} — Dihat`,
    description: product.shortDescription ?? undefined,
    robots: { index: false, follow: false },
  };
}

const FACTS = ["100% Natural", "No Added Sugar", "Unfiltered", "Sustainably Sourced"];

export default async function NewProductPage({ params }: Params) {
  const { slug } = await params;
  const product = await findProduct(slug);
  if (!product) notFound();

  // Variety ki design-info (accent color, botanical, contrast) — API mein
  // nahi hai, `varieties.ts` se aati hai. Agar kabhi koi naya product DB
  // mein aa jaaye jo in 4 varieties mein nahi hai, to bhi page crash nahi
  // hota — bas neutral panel dikhta hai, botanical/accent ke bina.
  const variety = varieties.find((v) => v.slug === slug);
  const light = variety?.textOn === "light";
  const panelText = light ? "var(--dn-bg)" : "var(--dn-ink)";
  const Botanical = variety?.botanical;
  const otherVarieties = varieties.filter((v) => v.slug !== slug);

  return (
    <>
      <Nav />
      <TrackProductView slug={product.slug} />

      <section style={{ padding: "var(--dn-space-section-sm) var(--dn-page-pad) 0" }}>
        <div
          className="mx-auto grid grid-cols-1 gap-12 md:grid-cols-2 md:gap-16"
          style={{ maxWidth: "var(--dn-page-max)" }}
        >
          {/* ---- Slider — accent panel, botanical bleeding behind ----
              Showcase card jo grammar use karti hai wahi yahan bhi:
              accent background + botanical kinare pe crop + photo upar.
              Isse showcase card se product page tak ek hi visual dhaaga
              chalta hai, alag duniya jaisa nahi lagta. */}
          <div
            className="relative overflow-hidden rounded-[14px] p-6 md:p-10"
            style={{ background: variety?.accent ?? "var(--dn-acacia)", color: panelText }}
          >
            {Botanical && (
              <div
                className="pointer-events-none absolute -right-14 -top-10 h-[70%] w-[70%] opacity-[0.18]"
                aria-hidden
              >
                <Botanical color={panelText} />
              </div>
            )}
            <div className="relative">
              <ProductCompare
                outside={product.images.box ?? ""}
                inside={product.images.bottle ?? ""}
                alt={product.name}
              />
            </div>
          </div>

          {/* ---- Details ---- */}
          <div className="md:pt-4">
            <p
              className="text-[var(--dn-text-eyebrow)] uppercase tracking-[0.3em] opacity-70"
              style={{ fontFamily: "var(--dn-font-body)" }}
            >
              Dihat · {product.name}
            </p>
            <h1
              className="mt-4"
              style={{
                fontFamily: "var(--dn-font-display)",
                fontStyle: "italic",
                fontSize: "var(--dn-text-h1)",
                lineHeight: 1.05,
                fontVariationSettings: '"WONK" 1, "opsz" 90, "SOFT" 0',
              }}
            >
              {product.name}
            </h1>

            <p className="mt-5 text-2xl" style={{ fontFamily: "var(--dn-font-body)" }}>
              {formatPrice(product.price)}
            </p>
            {product.size && (
              <p className="mt-1 text-sm opacity-60" style={{ fontFamily: "var(--dn-font-body)" }}>
                {product.size}
              </p>
            )}

            <BuyRow
              slug={product.slug}
              inStock={product.inStock}
              maxQty={product.maxPurchaseQty}
              className="mt-9 max-w-sm"
            />

            {product.stockLeft != null && (
              <p className="mt-3 text-sm opacity-70" style={{ fontFamily: "var(--dn-font-body)" }}>
                {shopCopy.onlyNAvailable(product.stockLeft)}
              </p>
            )}

            {product.description.length > 0 && (
              <div className="mt-12 max-w-prose" style={{ fontFamily: "var(--dn-font-body)" }}>
                {product.description.map((para) => (
                  <p key={para} className="mt-4 text-[var(--dn-text-body-lg)] leading-relaxed opacity-90 first:mt-0">
                    {para}
                  </p>
                ))}
              </div>
            )}

            {/* Bottle label ke daave — showcase se pehle bhi yahi list */}
            <ul
              className="mt-10 grid grid-cols-2 gap-y-3 border-t pt-6 text-sm opacity-75"
              style={{ borderColor: "var(--dn-ink-faint)", fontFamily: "var(--dn-font-body)" }}
            >
              {FACTS.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* ---- Baaki honeys ---- */}
      {otherVarieties.length > 0 && (
        <Reveal>
          <section style={{ padding: "var(--dn-space-section) var(--dn-page-pad)" }}>
            <div className="mx-auto" style={{ maxWidth: "var(--dn-page-max)" }}>
              <p
                className="text-[var(--dn-text-eyebrow)] uppercase tracking-[0.3em] opacity-70"
                style={{ fontFamily: "var(--dn-font-body)" }}
              >
                More from the forest
              </p>
              <div className="mt-8 grid grid-cols-2 gap-6 lg:grid-cols-3">
                {otherVarieties.map((v) => {
                  const vLight = v.textOn === "light";
                  return (
                    <a
                      key={v.slug}
                      href={`/new/shop/${v.slug}`}
                      className="flex items-center gap-4 rounded-[10px] p-5"
                      style={{ background: v.accent, color: vLight ? "var(--dn-bg)" : "var(--dn-ink)" }}
                    >
                      <span
                        style={{
                          fontFamily: "var(--dn-font-display)",
                          fontStyle: "italic",
                          fontSize: "1.4rem",
                          fontVariationSettings: '"WONK" 0, "opsz" 40, "SOFT" 20',
                        }}
                      >
                        {v.name}
                      </span>
                    </a>
                  );
                })}
              </div>
            </div>
          </section>
        </Reveal>
      )}

      <Footer />
    </>
  );
}
