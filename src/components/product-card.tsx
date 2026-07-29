import Link from "next/link";

import { ProductMedia } from "@/components/product-media";
import { ProductBuyRow } from "@/components/product-buy-row";
import { formatPrice, type Product } from "@/content/products";
import { shopCopy } from "@/content/site";

/**
 * Do layouts, dono centered:
 *
 *   "detailed" — photo, naam, price, aur (− 1 +) + "Add to cart".
 *                Homepage ke featured section mein.
 *
 *   "minimal"  — photo, naam, price. Bas. Shop grid isi ko use karta hai.
 *
 * Dono mein photo box se bottle mein badalti hai (dekho `product-media.tsx`).
 */
export function ProductCard({
  product,
  variant = "detailed",
}: {
  product: Product;
  variant?: "detailed" | "minimal";
}) {
  return (
    <div className="flex flex-col">
      <Link
        href={`/shop/${product.slug}`}
        className="relative block aspect-[4/5] w-full"
      >
        <ProductMedia
          box={product.images.box}
          bottle={product.images.bottle}
          alt={product.name}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 50vw, 100vw"
        />
      </Link>

      <div className="mt-8 text-center">
        <h3 className="text-h4">
          <Link href={`/shop/${product.slug}`}>{product.name}</Link>
        </h3>

        <p className="mt-1 text-meta">{formatPrice(product.price)}</p>

        {product.stockLeft !== undefined && (
          <p className="mt-1 text-meta opacity-70">
            {shopCopy.onlyNAvailable(product.stockLeft)}
          </p>
        )}

        {variant === "detailed" && (
          <ProductBuyRow
            slug={product.slug}
            inStock={product.inStock}
            centered
            className="mt-6"
          />
        )}
      </div>
    </div>
  );
}
