import Link from "next/link";

import { ProductMedia } from "@/components/product-media";
import { ProductBuyRow } from "@/components/product-buy-row";
import { formatPrice, type Product } from "@/content/products";
import { shopCopy } from "@/content/site";
import { cn } from "@/lib/utils";

/**
 * Do layouts, dono centered:
 *
 *   "detailed" — photo, naam, price, aur (− 1 +) + "Add to cart".
 *                Homepage ke featured section mein.
 *
 *   "minimal"  — photo, naam, price. Bas. Shop grid isi ko use karta hai.
 *
 * Dono mein photo box se bottle mein badalti hai (dekho `product-media.tsx`).
 *
 * ── ALIGNMENT ──────────────────────────────────────────────────
 * Card `h-full flex-col` hai aur buy row `mt-auto` pe. Isliye grid ki har
 * row mein "Add to cart" ek hi line pe rehta hai, chahe kisi product ka
 * naam do line le le ya uspe "Only 3 available" likha ho.
 *
 * Pehle aisa nahi tha: "Only 3 available" wala card apna button neeche
 * dhakel deta tha, aur sold-out card pe stepper hi nahi hota tha — to
 * chaaron buttons alag-alag height pe baith jaate the.
 */
export function ProductCard({
  product,
  variant = "detailed",
}: {
  product: Product;
  variant?: "detailed" | "minimal";
}) {
  const soldOut = !product.inStock;

  return (
    <div className="flex h-full flex-col">
      <Link
        href={`/shop/${product.slug}`}
        className="relative block aspect-[4/5] w-full"
      >
        <ProductMedia
          box={product.images.box ?? ""}
          bottle={product.images.bottle ?? ""}
          alt={product.name}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
          // Sold out photo halki — pehli nazar mein hi pata chal jaaye
          className={cn(soldOut && "opacity-40")}
        />

        {/* Sold out ka nishaan photo par hi.
            Shop grid ("minimal") mein buy row hoti hi nahi, to pehle
            sold-out product bilkul normal dikhta tha — user add karne
            product page tak jaata, tab pata chalta. */}
        {soldOut && (
          <span className="absolute left-0 top-4 bg-ink/85 px-4 py-1.5 text-body-sm tracking-wide text-paper">
            {shopCopy.soldOut}
          </span>
        )}
      </Link>

      <div className="mt-8 flex flex-1 flex-col text-center">
        <h3 className="text-h4">
          <Link href={`/shop/${product.slug}`}>{product.name}</Link>
        </h3>

        <p className={cn("mt-1 text-meta", soldOut && "opacity-50")}>
          {formatPrice(product.price)}
        </p>

        {/* Stock ki line — sold out ho to wahi, warna "Only N available".
            Dono na hon to bhi ye jagah ghere rehti hai (min-h), taaki har
            card mein neeche wali cheezein ek hi height pe rahein. */}
        <p className="mt-1 min-h-[1.5em] text-meta opacity-70">
          {soldOut
            ? shopCopy.soldOut
            : product.stockLeft != null
              ? shopCopy.onlyNAvailable(product.stockLeft)
              : ""}
        </p>

        {variant === "detailed" && (
          // mt-auto: button hamesha card ke sabse neeche, isliye saare
          // cards ke buttons ek line mein
          <ProductBuyRow
            slug={product.slug}
            inStock={product.inStock}
            maxQty={product.maxPurchaseQty}
            centered
            className="mt-auto pt-6"
          />
        )}
      </div>
    </div>
  );
}
