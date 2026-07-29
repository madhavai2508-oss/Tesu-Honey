import type { Metadata } from "next";

import { Container, Section } from "@/components/section";
import { ButtonLink } from "@/components/ui/button-link";
import { contact, orderConfirmedCopy } from "@/content/site";

export const metadata: Metadata = {
  title: orderConfirmedCopy.title,
};

/** Payment reference query se aata hai, taaki user ke paas ek number rahe */
export default async function OrderConfirmedPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;

  return (
    <Section theme="white" height="medium">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-h2">{orderConfirmedCopy.heading}</h1>
          <p className="mt-6 text-body-lg">{orderConfirmedCopy.line}</p>

          {ref && (
            <div className="mt-10 border-y border-black/10 py-6">
              <p className="text-body-sm opacity-60">
                {orderConfirmedCopy.reference}
              </p>
              <p className="mt-1 font-mono text-body break-all">{ref}</p>
            </div>
          )}

          <p className="mt-10 text-body-sm opacity-70">
            {orderConfirmedCopy.questions}{" "}
            <a href={`mailto:${contact.email}`} className="underline">
              {contact.email}
            </a>
          </p>

          <ButtonLink href="/shop" className="mt-12 inline-flex">
            {orderConfirmedCopy.continueShopping}
          </ButtonLink>
        </div>
      </Container>
    </Section>
  );
}
