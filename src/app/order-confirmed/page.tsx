import type { Metadata } from "next";

import { Container, Section } from "@/components/section";
import { ButtonLink } from "@/components/ui/button-link";
import { contact, orderConfirmedCopy } from "@/content/site";

export const metadata: Metadata = {
  title: orderConfirmedCopy.title,
};

export default function OrderConfirmedPage() {
  return (
    <Section theme="white" height="medium">
      <Container>
        <div className="mx-auto max-w-2xl text-center">
          <h1 className="text-h2">{orderConfirmedCopy.heading}</h1>
          <p className="mt-6 text-body-lg">{orderConfirmedCopy.line}</p>
          <p className="mt-6 text-body-sm opacity-70">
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
