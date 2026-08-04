import type { Metadata } from "next";

import { Container, Section } from "@/components/section";
import { ProductCard } from "@/components/product-card";
import { GiftingSection } from "@/components/gifting-section";
import { api, safeRead } from "@/lib/api";
import { shopCopy } from "@/content/site";

export const metadata: Metadata = {
  title: "Shop",
};

export default async function ShopPage() {
  // Products ab database se aate hain. `api.products()` cached hai (5 min),
  // isliye har visitor ke liye DB call nahi hoti.
  //
  // safeRead isliye ki API na chale to build/page crash na ho — shop khaali
  // dikhega aur agli revalidate pe bhar jaayega.
  const products = await safeRead(api.products(), [], "Shop products");

  return (
    <>
      <Section theme="white" height="medium">
        <Container>
          <h1 className="text-h3">Shop</h1>

          {products.length === 0 ? (
            <p className="mt-16 text-body opacity-60">{shopCopy.unavailable}</p>
          ) : (
            /* Bade gaps jaan-bujh ke — reference layout ki tarah photos ko
               khoob jagah milni chahiye.
               items-stretch se har card poori height leta hai, taaki naam
               chhota-bada ya "Only 3 available" hone par bhi neeche wali
               line sab cards mein ek hi jagah rahe. */
            <div className="mt-24 grid grid-cols-1 items-stretch gap-x-16 gap-y-28 sm:grid-cols-2 lg:grid-cols-4">
              {products.map((product) => (
                <ProductCard
                  key={product.slug}
                  product={product}
                  variant="minimal"
                />
              ))}
            </div>
          )}
        </Container>
      </Section>

      {/* Homepage wala hi gifting section — products ke neeche.
          Products prop se jaate hain kyunki wo client component hai.
          Products hi na hon to gifting ka koi matlab nahi. */}
      {products.length > 0 && <GiftingSection products={products} />}
    </>
  );
}
