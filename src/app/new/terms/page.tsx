import type { Metadata } from "next";
import Link from "next/link";

import { InfoShell, PolicySections, type InfoSection } from "../components/info/InfoPage";
import { contact } from "../footer-content";

export const metadata: Metadata = {
  title: "Terms & Conditions",
  description: "The terms that apply when you use dihat.in and buy from Dihat.",
  alternates: { canonical: "https://dihat.in/terms" },
};

/*
  Interim terms, owner ki taraf se. Kisi wakeel se review karwa ke
  final karna hai — tab tak ye site ke asli tareeke (Razorpay, COD,
  shipping rules) se mel khaate hain.
*/
const sections: InfoSection[] = [
  {
    id: "about",
    heading: "About these terms",
    body: (
      <>
        <p>
          These terms apply to your use of <strong>dihat.in</strong> and to every order you
          place with Dihat (&ldquo;Dihat&rdquo;, &ldquo;we&rdquo;, &ldquo;us&rdquo;), Plot No 50,
          behind C21 Mall, Commercial, Scheme 54 PU4, Indore, Madhya Pradesh 452010, India.
        </p>
        <p>By using the website or placing an order, you agree to these terms. Please read them carefully.</p>
      </>
    ),
  },
  {
    id: "products",
    heading: "Products",
    body: (
      <p>
        We try to show our products as accurately as possible. Honey is a natural product, so
        colour, thickness and taste can vary slightly from batch to batch and season to season,
        and honey may crystallise over time. These are natural characteristics, not defects.
        Product images are for illustration.
      </p>
    ),
  },
  {
    id: "pricing",
    heading: "Prices & payment",
    body: (
      <>
        <p>
          All prices are in Indian Rupees (₹) and include applicable taxes. Delivery charges,
          if any, are shown at checkout before you pay. Prices and offers may change without
          notice, but the price you pay is the one shown when you place your order.
        </p>
        <p>
          Online payments are processed securely by Razorpay. We do not see or store your full
          card details. Cash on Delivery is offered on eligible orders.
        </p>
      </>
    ),
  },
  {
    id: "orders",
    heading: "Orders",
    body: (
      <>
        <p>
          An order is confirmed once payment succeeds (or, for Cash on Delivery, once we accept
          it). We may cancel an order and refund you in full if a product is unavailable, if
          there is an obvious pricing error, or if we suspect fraud or misuse.
        </p>
        <p>Online orders are limited to 10 units per product. For larger quantities, please contact us.</p>
      </>
    ),
  },
  {
    id: "delivery",
    heading: "Delivery, returns & refunds",
    body: (
      <p>
        Delivery, cancellations, returns and refunds are covered by our{" "}
        <Link href="/shipping-returns">Shipping &amp; returns</Link> policy, which forms part of
        these terms.
      </p>
    ),
  },
  {
    id: "coupons",
    heading: "Coupons & offers",
    body: (
      <p>
        Coupons and offers are subject to their own conditions, cannot be exchanged for cash,
        and may be withdrawn at any time. Only one coupon can be used per order unless stated
        otherwise.
      </p>
    ),
  },
  {
    id: "use",
    heading: "Using the website",
    body: (
      <p>
        You agree not to misuse the website &mdash; for example by attempting to gain
        unauthorised access, disrupting the service, or placing orders with false details.
        All content on this site, including the Dihat name, logo, images and text, belongs to
        Dihat and may not be copied without our written permission.
      </p>
    ),
  },
  {
    id: "health",
    heading: "Health information",
    body: (
      <p>
        Information on this website is general and is not medical advice. Honey should not be
        given to infants under 12 months. If you have diabetes, allergies or other health
        conditions, please consult a doctor before use.
      </p>
    ),
  },
  {
    id: "liability",
    heading: "Liability",
    body: (
      <p>
        To the extent permitted by law, our liability for any order is limited to the amount
        you paid for it. We are not responsible for delays or failures caused by events outside
        our reasonable control.
      </p>
    ),
  },
  {
    id: "law",
    heading: "Governing law",
    body: (
      <p>
        These terms are governed by the laws of India. Any dispute is subject to the exclusive
        jurisdiction of the courts at Indore, Madhya Pradesh.
      </p>
    ),
  },
  {
    id: "changes",
    heading: "Changes & contact",
    body: (
      <p>
        We may update these terms from time to time; the latest version will always be on this
        page. Questions? Call <a href={contact.tel}>{contact.phone}</a> or email{" "}
        <a href="mailto:sales@dihat.in">sales@dihat.in</a>.
      </p>
    ),
  },
];

export default function TermsPage() {
  return (
    <InfoShell eyebrow="Legal" title="Terms & conditions" updated="13 October 2026">
      <PolicySections sections={sections} />
    </InfoShell>
  );
}
