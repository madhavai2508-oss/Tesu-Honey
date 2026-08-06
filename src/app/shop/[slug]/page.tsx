import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container, Section } from "@/components/section";
import { ProductBuyRow } from "@/components/product-buy-row";
import { ProductGallery, type GallerySlide } from "@/components/product-gallery";
import { TrackProductView } from "@/components/track-product-view";
import { formatPrice } from "@/content/products";
import { shopCopy } from "@/content/site";
import { api, ApiError, type ApiProduct } from "@/lib/api";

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

/**
 * Slider ke slides. Box pehle — customer ko pack hi pehle milta hai.
 * Jis photo ka URL nahi hai wo apne aap nikal jaati hai, isliye ek hi photo
 * wale product pe slider ki jagah seedhi photo dikhti hai.
 */
function buildSlides(product: ApiProduct): GallerySlide[] {
  const slides: GallerySlide[] = [];

  if (product.images.box) {
    slides.push({
      src: product.images.box,
      alt: `${product.name} packaging`,
      label: "Outside",
    });
  }

  if (product.images.bottle) {
    slides.push({
      src: product.images.bottle,
      alt: product.name,
      label: "Inside",
    });
  }

  return slides;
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
              Slider: box (bahar se) pehle, phir bottle (andar kya hai).
              Box pehle isliye ki customer ko wahi milta hai — pack khulne se
              pehle wahi haath mein aata hai.

              Yahan box→bottle wala hover/scroll effect JAAN-BUJH KE nahi hai
              (wo shop grid pe hai). Product page pe user dono cheezein
              saaf-saaf dekhna chahta hai, isliye slider. */}
          <ProductGallery slides={buildSlides(product)} />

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
