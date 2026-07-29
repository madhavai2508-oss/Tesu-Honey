import type { Metadata } from "next";

import { Container, Section } from "@/components/section";
import { ProductCard } from "@/components/product-card";
import { GiftingSection } from "@/components/gifting-section";
import { products } from "@/content/products";

export const metadata: Metadata = {
  title: "Shop",
};

export default function ShopPage() {
  return (
    <>
      <Section theme="white" height="medium">
        <Container>
          <h1 className="text-h3">Shop</h1>

          {/* Bade gaps jaan-bujh ke — reference layout ki tarah photos ko
              khoob jagah milni chahiye. */}
          <div className="mt-24 grid grid-cols-1 gap-x-16 gap-y-28 sm:grid-cols-2 lg:grid-cols-4">
            {products.map((product) => (
              <ProductCard
                key={product.slug}
                product={product}
                variant="minimal"
              />
            ))}
          </div>
        </Container>
      </Section>

      {/* Homepage wala hi gifting section — products ke neeche */}
      <GiftingSection />
    </>
  );
}
