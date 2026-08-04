"use client";

import Link from "next/link";

import { Container, Section } from "@/components/section";
import { Media } from "@/components/media";
import { CartNotices, OrderTotals } from "@/components/order-summary";
import { ButtonLink } from "@/components/ui/button-link";
import { formatPrice } from "@/content/products";
import { cartCopy } from "@/content/site";
import type { PricedLine } from "@/lib/api";
import { useCart } from "@/lib/cart-store";
import { useCartPricing } from "@/lib/use-cart-pricing";
import { cn } from "@/lib/utils";

export default function CartPage() {
  const { lines, setQty, remove, ready } = useCart();
  const { cart, loading, error, notices } = useCartPricing();

  // localStorage padhne se pehle kuch mat dikhao — warna khaali cart ek
  // pal ke liye flash karta hai
  if (!ready) {
    return (
      <Section theme="white" height="medium">
        <Container>
          <h1 className="text-h3">{cartCopy.heading}</h1>
        </Container>
      </Section>
    );
  }

  if (lines.length === 0) {
    return (
      <Section theme="white" height="medium">
        <Container>
          <h1 className="text-h3">{cartCopy.heading}</h1>
          {/* Cart khaali ho gaya kyunki server ne sab hata diya — to wajah
              dikhni chahiye, warna cart bina bataye khaali ho gaya lagega */}
          <CartNotices notices={notices} className="mt-8" />
          <p className="mt-6 text-body">{cartCopy.empty}</p>
          <ButtonLink href="/shop" className="mt-10 inline-flex">
            {cartCopy.shopNow}
          </ButtonLink>
        </Container>
      </Section>
    );
  }

  if (error) {
    return (
      <Section theme="white" height="medium">
        <Container>
          <h1 className="text-h3">{cartCopy.heading}</h1>
          <p className="mt-6 text-body text-destructive">{error}</p>
        </Container>
      </Section>
    );
  }

  // Pehli baar load hone tak — cart hai, bas daam aana baaki hai
  if (!cart) {
    return (
      <Section theme="white" height="medium">
        <Container>
          <h1 className="text-h3">{cartCopy.heading}</h1>
          <p className="mt-6 text-body opacity-60">Loading your cart…</p>
        </Container>
      </Section>
    );
  }

  // Server ne saari lines hata di hon (sab sold out) — cart khaali jaisa hi hai
  if (cart.lines.length === 0) {
    return (
      <Section theme="white" height="medium">
        <Container>
          <h1 className="text-h3">{cartCopy.heading}</h1>
          <CartNotices notices={notices} className="mt-8" />
          <p className="mt-6 text-body">{cartCopy.empty}</p>
          <ButtonLink href="/shop" className="mt-10 inline-flex">
            {cartCopy.shopNow}
          </ButtonLink>
        </Container>
      </Section>
    );
  }

  return (
    <Section theme="white" height="medium">
      <Container>
        <h1 className="text-h3">{cartCopy.heading}</h1>

        {/* Server ne kuch badla (sold out, limit) to sabse upar dikhao */}
        <CartNotices notices={notices} className="mt-8" />

        {/* Daam refresh hote waqt halka fade — number badalte dikhein
            par layout na hile */}
        <ul
          className={cn(
            "mt-16 divide-y divide-black/10 border-y border-black/10 transition-opacity",
            loading && "opacity-60",
          )}
        >
          {cart.lines.map((line) => (
            <CartRow
              key={line.lineId}
              line={line}
              onDecrease={() => setQty(line.lineId, line.qty - 1)}
              onIncrease={() => setQty(line.lineId, line.qty + 1)}
              onRemove={() => remove(line.lineId)}
            />
          ))}
        </ul>

        {/* Mobile pe poori chaudai, desktop pe daayein taraf ek patti */}
        <div className="mt-12 md:ml-auto md:w-80">
          <OrderTotals cart={cart} />
          <ButtonLink href="/checkout" className="mt-8 w-full">
            {cartCopy.checkout}
          </ButtonLink>
        </div>
      </Container>
    </Section>
  );
}

function CartRow({
  line,
  onDecrease,
  onIncrease,
  onRemove,
}: {
  line: PricedLine;
  onDecrease: () => void;
  onIncrease: () => void;
  onRemove: () => void;
}) {
  // maxQty server se aata hai (admin limit + asli stock), hardcoded nahi
  const atMax = line.qty >= line.maxQty;

  return (
    <li className="flex gap-4 py-8 sm:gap-6">
      <ItemImage line={line} />

      <div className="flex min-w-0 flex-1 flex-col justify-between">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0">
            <h2 className="text-h4">
              {line.href ? <Link href={line.href}>{line.title}</Link> : line.title}
            </h2>
            {line.subtitle && (
              <p className="mt-1 text-body-sm opacity-60">{line.subtitle}</p>
            )}
          </div>
          {/* Price mobile pe naam ke bagal mein — neeche alag column
              mein rakhne se chhoti screen pe jagah nahi bachti */}
          <p className="text-meta whitespace-nowrap">
            {formatPrice(line.lineTotal)}
          </p>
        </div>

        <div className="mt-6 flex flex-wrap items-center gap-4 sm:gap-6">
          <div className="flex items-center border border-black/20">
            <button
              type="button"
              aria-label={cartCopy.decrease}
              onClick={onDecrease}
              className="px-3 py-1 text-body"
            >
              −
            </button>
            <span className="min-w-8 text-center text-meta tabular-nums">
              {line.qty}
            </span>
            <button
              type="button"
              aria-label={cartCopy.increase}
              disabled={atMax}
              onClick={onIncrease}
              className="px-3 py-1 text-body disabled:opacity-25"
              // Limit pe pahunch gaye to wajah bata do, warna button bas
              // bekaar sa dikhta hai
              title={atMax ? `Maximum ${line.maxQty} per order` : undefined}
            >
              +
            </button>
          </div>

          <button
            type="button"
            onClick={onRemove}
            className="text-body-sm opacity-60 underline-offset-4 hover:underline"
          >
            {cartCopy.remove}
          </button>
        </div>
      </div>
    </li>
  );
}

function ItemImage({ line }: { line: PricedLine }) {
  const image = (
    <Media
      src={line.imageUrl ?? ""}
      alt={line.title}
      fill
      sizes="128px"
      className="object-contain"
    />
  );

  // Mobile pe chhoti — 375px screen pe badi thumbnail naam aur price
  // dono ke liye jagah nahi chhodti
  const className = "relative aspect-square w-20 shrink-0 sm:w-28";

  return line.href ? (
    <Link href={line.href} className={className}>
      {image}
    </Link>
  ) : (
    <div className={className}>{image}</div>
  );
}
