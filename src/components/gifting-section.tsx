"use client";

import { useMemo, useState } from "react";

import { Container, Section } from "@/components/section";
import { Media } from "@/components/media";
import { Button } from "@/components/ui/button";
import { formatPrice, type Product } from "@/content/products";
import { gifting } from "@/content/site";
import { comboImage } from "@/lib/gifting";
import { useCart } from "@/lib/cart-store";
import { cn } from "@/lib/utils";

/**
 * Gifting section — homepage pe products ke just neeche.
 *
 * User flavours chunta hai, aur us combo ki gift-pack photo dikhti hai.
 * Photo ka path slugs se apne aap banta hai (dekho `lib/gifting.ts`),
 * isliye naya combo add karne ke liye sirf image file daalni hoti hai.
 *
 * Products ab prop se aate hain. Ye component "use client" hai, aur database
 * se products laana server ka kaam hai — isliye parent page fetch karke
 * yahan bhej deta hai.
 */
export function GiftingSection({ products }: { products: Product[] }) {
  const { addGift } = useCart();

  // Shuruaat mein pehle do IN-STOCK flavours chune hue — taaki section khaali
  // na lage, aur pehla combo hi "sold out" na nikle
  const [selected, setSelected] = useState<string[]>(() =>
    products
      .filter((p) => p.inStock)
      .slice(0, gifting.minFlavours)
      .map((p) => p.slug),
  );
  const [added, setAdded] = useState(false);

  function toggle(slug: string) {
    setAdded(false);
    setSelected((prev) => {
      if (prev.includes(slug)) return prev.filter((s) => s !== slug);
      // Limit poori ho chuki hai — naya flavour add nahi hoga
      if (prev.length >= gifting.maxFlavours) return prev;
      return [...prev, slug];
    });
  }

  const chosen = useMemo(
    () => products.filter((p) => selected.includes(p.slug)),
    [products, selected],
  );

  const total = chosen.reduce((sum, p) => sum + p.price, 0);
  const atLimit = selected.length >= gifting.maxFlavours;
  /** Poora combo bana ho tabhi photo dikhti hai — adhoore combo ki photo hoti hi nahi */
  const complete = selected.length >= gifting.minFlavours;
  const image = complete ? comboImage(selected) : null;

  return (
    <Section theme="white" height="medium">
      <Container>
        <div className="mx-auto max-w-3xl text-center">
          <h2 className="text-h3">{gifting.heading}</h2>
          <p className="mt-4 text-body">{gifting.line}</p>
        </div>

        <div className="mt-20 grid grid-cols-1 items-center gap-16 md:grid-cols-2 md:gap-20">
          {/* ---- Combo ki photo (gift-pack photos landscape 5:4 hain) ---- */}
          <div className="relative aspect-[5/4] w-full">
            {image ? (
              <Media
                key={image}
                src={image}
                alt={`${chosen.map((p) => p.shortName).join(" + ")} gift box`}
                fill
                sizes="(min-width: 768px) 50vw, 100vw"
                className="object-contain"
              />
            ) : (
              <div className="flex h-full w-full items-center justify-center bg-brand-tint">
                <p className="text-body-sm opacity-50">{gifting.emptyLine}</p>
              </div>
            )}
          </div>

          {/* ---- Flavour chuno ---- */}
          <div>
            <div className="flex flex-wrap gap-3">
              {products.map((product) => {
                const isOn = selected.includes(product.slug);
                // Limit poori ho gayi ya flavour sold out — dono mein tag band
                const locked = !isOn && (atLimit || !product.inStock);
                return (
                  <button
                    key={product.slug}
                    type="button"
                    aria-pressed={isOn}
                    disabled={locked}
                    onClick={() => toggle(product.slug)}
                    className={cn(
                      "rounded-[6.8px] border px-5 py-3 text-body-sm transition-colors",
                      isOn
                        ? "border-transparent bg-brand-light text-ink"
                        : locked
                          ? "cursor-not-allowed border-black/10 text-ink/30"
                          : "border-black/20 hover:border-black",
                    )}
                  >
                    {product.shortName}
                  </button>
                );
              })}
            </div>

            <p className="mt-4 text-body-sm opacity-50">{gifting.limitNote}</p>

            <div className="mt-10 border-t border-black/10 pt-8">
              {complete ? (
                <>
                  <p className="text-body">
                    {chosen.map((p) => p.shortName).join(" + ")}
                  </p>
                  <p className="mt-3 text-h4">{formatPrice(total)}</p>
                </>
              ) : (
                <p className="text-body opacity-60">{gifting.emptyLine}</p>
              )}

              <Button
                variant="brand"
                size="brand"
                className="mt-8"
                disabled={!complete}
                onClick={() => {
                  // Cart mein EK gift box line banti hai, alag-alag jars nahi
                  addGift(selected, 1);
                  setAdded(true);
                  window.setTimeout(() => setAdded(false), 1600);
                }}
              >
                {added ? gifting.addedLabel : gifting.ctaLabel}
              </Button>
            </div>
          </div>
        </div>
      </Container>
    </Section>
  );
}
