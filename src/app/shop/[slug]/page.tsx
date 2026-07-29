import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container, Section } from "@/components/section";
import { Media } from "@/components/media";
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
          {/* ---- Photos ----
              Yahan box→bottle wala hover/scroll effect JAAN-BUJH KE nahi hai.
              Product page pe user dono cheezein saaf-saaf dekhna chahta hai,
              isliye dono photos alag-alag dikhti hain — bottle pehle (cover),
              box uske neeche. */}
          <div className="flex flex-col gap-4">
            <div className="relative aspect-[4/5] w-full">
              <Media
                src={product.images.bottle}
                alt={product.name}
                fill
                priority
                sizes="(min-width: 768px) 50vw, 100vw"
                className="object-contain"
              />
            </div>
            <div className="relative aspect-[4/5] w-full">
              <Media
                src={product.images.box}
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
