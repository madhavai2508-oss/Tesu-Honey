import type { Metadata } from "next";
import Link from "next/link";

import { InfoShell, PolicySections, type InfoSection } from "../components/info/InfoPage";
import { contact } from "../footer-content";

export const metadata: Metadata = {
  title: "Shipping & Returns",
  description: "Delivery charges, timelines, damaged parcels, returns and refunds at Dihat.",
  alternates: { canonical: "https://dihat.in/shipping-returns" },
};

/* Shipping ₹99 / free above ₹1,500 / COD ₹5,000 — live checkout config se. */
const sections: InfoSection[] = [
  {
    id: "charges",
    heading: "Delivery charges",
    body: (
      <>
        <p>
          Standard delivery is <strong>₹99 per order</strong> anywhere we deliver in India.
          Orders above <strong>₹1,500</strong> ship free.
        </p>
        <p>The delivery charge, if any, is shown in your cart before you pay.</p>
      </>
    ),
  },
  {
    id: "timelines",
    heading: "Dispatch & delivery times",
    body: (
      <>
        <ul>
          <li>Orders are usually dispatched within <strong>4&ndash;5 working days</strong>.</li>
          <li>
            Delivery normally takes <strong>3&ndash;7 working days</strong> after dispatch,
            depending on your location.
          </li>
          <li>Remote areas, public holidays and peak seasons can take a little longer.</li>
        </ul>
        <p>
          We deliver to most pin codes in India. Enter your pin code at checkout to confirm
          delivery and Cash on Delivery availability.
        </p>
      </>
    ),
  },
  {
    id: "tracking",
    heading: "Tracking your order",
    body: (
      <p>
        You can see your orders and their status on <Link href="/orders">My orders</Link> by
        signing in with the email or phone number used at checkout. You can also call us on{" "}
        <a href={contact.tel}>{contact.phone}</a> with your order number.
      </p>
    ),
  },
  {
    id: "cod",
    heading: "Cash on Delivery",
    body: (
      <p>
        Cash on Delivery is available on orders up to <strong>₹5,000</strong> for serviceable
        pin codes. Please keep the exact amount ready. Refusing a COD parcel without reason
        may stop COD being offered on future orders.
      </p>
    ),
  },
  {
    id: "damaged",
    heading: "Damaged, leaking or wrong items",
    body: (
      <>
        <p>
          We pack every glass jar with care, but if your parcel arrives damaged, a jar is
          leaking, or you received the wrong item:
        </p>
        <ul>
          <li>Contact us within <strong>48 hours of delivery</strong>.</li>
          <li>Share your order number and clear photos of the parcel and the product.</li>
          <li>Keep the product and packaging until the issue is resolved.</li>
        </ul>
        <p>Once verified, we&rsquo;ll send a replacement or give you a full refund for the affected items, at no cost to you.</p>
      </>
    ),
  },
  {
    id: "returns",
    heading: "Returns",
    body: (
      <>
        <p>
          Honey is a food product, so for hygiene and safety reasons we can&rsquo;t accept
          returns of <strong>opened or used</strong> jars, or returns for a change of mind.
        </p>
        <p>
          Unopened products with a genuine problem can be reported within 7 days of delivery
          and we&rsquo;ll review each case individually.
        </p>
      </>
    ),
  },
  {
    id: "cancellations",
    heading: "Cancellations",
    body: (
      <p>
        You can cancel an order any time <strong>before it is dispatched</strong> by calling{" "}
        <a href={contact.tel}>{contact.phone}</a>. Prepaid orders cancelled before dispatch
        are refunded in full. Once dispatched, an order can&rsquo;t be cancelled.
      </p>
    ),
  },
  {
    id: "refunds",
    heading: "Refunds",
    body: (
      <>
        <p>
          Approved refunds are processed to your <strong>original payment method</strong>{" "}
          within 5&ndash;7 working days. Your bank may take a few extra days to show it.
        </p>
        <p>For Cash on Delivery orders, we refund to a bank account or UPI ID you share with us.</p>
      </>
    ),
  },
];

export default function ShippingReturnsPage() {
  return (
    <InfoShell
      eyebrow="Help"
      title="Shipping & returns"
      intro="How we deliver your honey, and what we do if something isn’t right."
      updated="13 October 2026"
    >
      <PolicySections sections={sections} />
    </InfoShell>
  );
}
