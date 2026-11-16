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
  searchParams: Promise<{ ref?: string; id?: string }>;
}) {
  const { ref, id } = await searchParams;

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

          {/* Seedha honeys wale section pe — `/shop` purani site ka page
              tha, jo ab kahin se link bhi nahi hota. Order de chuke aadmi
              ko homepage pe chhod dena aur usse dobara neeche dhoondhne
              ko kehna, bina wajah ka ek kadam hai. */}
          {/* Bill, isi waqt.
              Paise katne ke turant baad hi log bill sabse zyada
              maangte hain, aur tab tak zyaadatar sign-in kiye hue
              nahi hote — isliye ye link order ke public id pe chalta
              hai, kisi khaate pe nahi. `id` na ho (purana link, ya
              koi seedha URL type kar de) to button dikhta hi nahi. */}
          <div className="mt-12 flex flex-wrap items-center justify-center gap-3">
            {id && (
              <ButtonLink href={`/orders/${id}/invoice`} className="inline-flex">
                Download bill
              </ButtonLink>
            )}
            <ButtonLink href="/#honeys" className="inline-flex">
              {orderConfirmedCopy.continueShopping}
            </ButtonLink>
          </div>

          <p className="mt-6 text-body-sm opacity-70">
            Track this order any time from{" "}
            <a href="/orders" className="underline">
              My orders
            </a>
            .
          </p>
        </div>
      </Container>
    </Section>
  );
}
