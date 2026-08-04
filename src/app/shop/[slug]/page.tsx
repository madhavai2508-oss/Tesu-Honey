import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container, Section } from "@/components/section";
import { Media } from "@/components/media";
import { ProductBuyRow } from "@/components/product-buy-row";
import { TrackProductView } from "@/components/track-product-view";
import { formatPrice } from "@/content/products";
import { shopCopy } from "@/content/site";
import { api, ApiError } from "@/lib/api";

type Params = { params: Promise<{ slug: string }> };

/**
 * Build ke waqt kaunse product pages banane hain — list API se aati hai.
 * Backend na chale (jaise CI mein) to build fail na ho, isliye khaali list
 * de dete hain; page tab request pe ban jaayega.
 */
export async function generateStaticParams() {
  try {
    const products = await api.products();
    return products.map((p) => ({ slug: p.slug }));
  } catch {
    return [];
  }
}

/** Product mila to wapas, warna null — 404 ke liye */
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
    title: product.name,
    description: product.shortDescription ?? undefined,
  };
}

export default async function ProductPage({ params }: Params) {
  const { slug } = await params;
  const product = await findProduct(slug);
  if (!product) notFound();

  return (
    <Section theme="white" height="medium">
      {/* Admin ke product analytics ke liye — anonymous view event */}
      <TrackProductView slug={product.slug} />

      <Container>
        <div className="grid grid-cols-1 gap-16 md:grid-cols-2 md:gap-20">
          {/* ---- Photos ----
              Yahan box→bottle wala hover/scroll effect JAAN-BUJH KE nahi hai.
              Product page pe user dono cheezein saaf-saaf dekhna chahta hai,
              isliye dono photos alag-alag dikhti hain — bottle pehle (cover),
              box uske neeche. */}
          <div className="flex flex-col gap-4">
            <div className="relative aspect-[4/5] w-full">
              <Media
                src={product.images.bottle ?? ""}
                alt={product.name}
                fill
                priority
                sizes="(min-width: 768px) 50vw, 100vw"
                className="object-contain"
              />
            </div>
            <div className="relative aspect-[4/5] w-full">
              <Media
                src={product.images.box ?? ""}
                alt={`${product.name} packaging`}
                fill
                sizes="(min-width: 768px) 50vw, 100vw"
                className="object-contain"
              />
            </div>
          </div>

          {/* ---- Details ---- */}
          <div className="md:pt-10">
            <h1 className="text-h2">{product.name}</h1>

            <p className="mt-6 text-h4">{formatPrice(product.price)}</p>

            {product.size && (
              <p className="mt-2 text-body-sm opacity-70">{product.size}</p>
            )}

            <ProductBuyRow
              slug={product.slug}
              inStock={product.inStock}
              maxQty={product.maxPurchaseQty}
              className="mt-10 max-w-sm"
            />

            {/* Stock kam ho to yahan bhi batao — user ko cart tak jaakar
                pata chale, ye theek nahi */}
            {product.stockLeft != null && (
              <p className="mt-3 text-body-sm opacity-70">
                {shopCopy.onlyNAvailable(product.stockLeft)}
              </p>
            )}

            <div className="mt-14 max-w-prose">
              {product.description.map((para) => (
                <p key={para} className="mt-6 text-body first:mt-0">
                  {para}
                </p>
              ))}
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}
