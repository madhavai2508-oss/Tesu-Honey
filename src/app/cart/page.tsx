"use client";

import Link from "next/link";

import { Container, Section } from "@/components/section";
import { Media } from "@/components/media";
import { ButtonLink } from "@/components/ui/button-link";
import { formatPrice, getProduct } from "@/content/products";
import { cartCopy, gifting } from "@/content/site";
import { useCart } from "@/lib/cart-store";
import {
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
            const { title, subtitle, href } = describe(line);
            const atMax = line.qty >= maxQty(line);

            return (
              <li key={id} className="flex gap-6 py-8">
                <ItemImage line={line} href={href} title={title} />

                <div className="flex flex-1 flex-col justify-between">
                  <div>
                    <h2 className="text-h4">
                      {href ? <Link href={href}>{title}</Link> : title}
                    </h2>
                    {subtitle && (
                      <p className="mt-1 text-body-sm opacity-60">{subtitle}</p>
                    )}
                  </div>

                  <div className="mt-4 flex items-center gap-6">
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

                <p className="text-meta whitespace-nowrap">
                  {formatPrice(linePrice(line) * line.qty)}
                </p>
              </li>
            );
          })}
        </ul>

        <div className="mt-12 flex flex-col items-end gap-6">
          <p className="text-h4">
            {cartCopy.subtotal}
            <span className="ml-6">{formatPrice(subtotal)}</span>
          </p>
          <p className="text-body-sm opacity-60">{cartCopy.shippingNote}</p>
          <ButtonLink href="/checkout">{cartCopy.checkout}</ButtonLink>
        </div>
      </Container>
    </Section>
  );
}

/**
 * Gift box ek hi line ki tarah dikhta hai — uski apni combo photo aur
 * "Tulsi + Acacia" wala subtitle. Alag-alag jars nahi dikhte.
 */
function describe(line: CartLine): {
  title: string;
  subtitle: string;
  href?: string;
} {
  if (line.kind === "product") {
    const product = getProduct(line.slug);
    return {
      title: product?.name ?? line.slug,
      subtitle: product?.size ?? "",
      href: `/shop/${line.slug}`,
    };
  }

  return {
    title: gifting.cartLabel,
    subtitle: line.slugs
      .map((slug) => getProduct(slug)?.shortName ?? slug)
      .join(" + "),
  };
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

  const className = "relative aspect-square w-24 shrink-0 sm:w-32";

  return href ? (
    <Link href={href} className={className}>
      {image}
    </Link>
  ) : (
    <div className={className}>{image}</div>
  );
}
