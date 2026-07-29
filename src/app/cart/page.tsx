"use client";

import Link from "next/link";

import { Container, Section } from "@/components/section";
import { Media } from "@/components/media";
import { OrderTotals } from "@/components/order-summary";
import { ButtonLink } from "@/components/ui/button-link";
import { formatPrice } from "@/content/products";
import { cartCopy } from "@/content/site";
import { useCart } from "@/lib/cart-store";
import {
  describeLine,
  lineId,
  lineImage,
  linePrice,
  maxQty,
  type CartLine,
} from "@/lib/cart-types";

export default function CartPage() {
  const { lines, subtotal, setQty, remove, ready } = useCart();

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

        <ul className="mt-16 divide-y divide-black/10 border-y border-black/10">
          {lines.map((line) => {
            const id = lineId(line);
            const { title, subtitle, href } = describeLine(line);
            const atMax = line.qty >= maxQty(line);

            return (
              <li key={id} className="flex gap-4 py-8 sm:gap-6">
                <ItemImage line={line} href={href} title={title} />

                <div className="flex min-w-0 flex-1 flex-col justify-between">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="text-h4">
                        {href ? <Link href={href}>{title}</Link> : title}
                      </h2>
                      {subtitle && (
                        <p className="mt-1 text-body-sm opacity-60">
                          {subtitle}
                        </p>
                      )}
                    </div>
                    {/* Price mobile pe naam ke bagal mein — neeche alag column
                        mein rakhne se chhoti screen pe jagah nahi bachti */}
                    <p className="text-meta whitespace-nowrap">
                      {formatPrice(linePrice(line) * line.qty)}
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-4 sm:gap-6">
                    <div className="flex items-center border border-black/20">
                      <button
                        type="button"
                        aria-label={cartCopy.decrease}
                        onClick={() => setQty(id, line.qty - 1)}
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
                        onClick={() => setQty(id, line.qty + 1)}
                        className="px-3 py-1 text-body disabled:opacity-25"
                      >
                        +
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => remove(id)}
                      className="text-body-sm opacity-60 underline-offset-4 hover:underline"
                    >
                      {cartCopy.remove}
                    </button>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>

        {/* Mobile pe poori chaudai, desktop pe daayein taraf ek patti */}
        <div className="mt-12 md:ml-auto md:w-80">
          <OrderTotals subtotal={subtotal} />
          <ButtonLink href="/checkout" className="mt-8 w-full">
            {cartCopy.checkout}
          </ButtonLink>
        </div>
      </Container>
    </Section>
  );
}

function ItemImage({
  line,
  href,
  title,
}: {
  line: CartLine;
  href?: string;
  title: string;
}) {
  const image = (
    <Media
      src={lineImage(line)}
      alt={title}
      fill
      sizes="128px"
      className="object-contain"
    />
  );

  // Mobile pe chhoti — 375px screen pe badi thumbnail naam aur price
  // dono ke liye jagah nahi chhodti
  const className = "relative aspect-square w-20 shrink-0 sm:w-28";

  return href ? (
    <Link href={href} className={className}>
      {image}
    </Link>
  ) : (
    <div className={className}>{image}</div>
  );
}
