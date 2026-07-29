import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container, Section } from "@/components/section";
import { ProductMedia } from "@/components/product-media";
import { ProductBuyRow } from "@/components/product-buy-row";
import { formatPrice, getProduct, products } from "@/content/products";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) return {};
  return {
    title: product.name,
    description: product.shortDescription,
  };
}

export default async function ProductPage({ params }: Params) {
  const { slug } = await params;
  const product = getProduct(slug);
  if (!product) notFound();

  return (
    <Section theme="white" height="medium">
      <Container>
        <div className="grid grid-cols-1 gap-16 md:grid-cols-2 md:gap-20">
          {/* ---- Photo: box se bottle ---- */}
          <div className="relative aspect-[4/5] w-full">
            <ProductMedia
              box={product.images.box}
              bottle={product.images.bottle}
              alt={product.name}
              priority
              sizes="(min-width: 768px) 50vw, 100vw"
            />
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
              className="mt-10 max-w-sm"
            />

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
