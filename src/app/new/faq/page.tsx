import type { Metadata } from "next";
import Link from "next/link";

import { InfoShell } from "../components/info/InfoPage";
import { contact } from "../footer-content";

export const metadata: Metadata = {
  title: "FAQ — Honey, Orders, Shipping & Payment",
  description:
    "Answers about Dihat honey, ordering, payment, delivery, returns and gifting.",
  alternates: { canonical: "https://dihat.in/faq" },
};

/*
  Shipping, COD aur quantity ke number live checkout config se mel
  khaate hain (/api/reference/checkout-form): ₹99 flat, ₹1,500 se upar
  free, COD ₹5,000 tak, ek product ke 10 tak. Wahan badle to yahan bhi.
*/
const groups: { id: string; title: string; items: { q: string; a: React.ReactNode }[] }[] = [
  {
    id: "honey",
    title: "Our honey",
    items: [
      {
        q: "Where does Dihat honey come from?",
        a: (
          <p>
            Our honey comes from our own apiaries in rural India. Each variety is collected
            from the season&rsquo;s bloom of a single flower source &mdash; tulsi, acacia,
            barseem or a mix of wildflowers &mdash; and packed in glass.
          </p>
        ),
      },
      {
        q: "Is there any added sugar or syrup?",
        a: (
          <p>
            No. Dihat honey is 100% natural with no added sugar, syrup, colour or flavour.
            What&rsquo;s in the jar is what the bees made.
          </p>
        ),
      },
      {
        q: "Which honeys do you sell, and in what sizes?",
        a: (
          <>
            <p>Four varieties, each with its own taste:</p>
            <ul>
              <li><strong>Tulsi</strong> &mdash; aromatic, with a gentle herbal finish</li>
              <li><strong>Acacia</strong> &mdash; light, delicate and mild</li>
              <li><strong>Multifloral</strong> &mdash; bold and full-bodied</li>
              <li><strong>Barseem</strong> &mdash; rich and malty</li>
            </ul>
            <p>Every variety comes in 125 g, 225 g and 400 g glass jars.</p>
          </>
        ),
      },
      {
        q: "My honey has turned thick or grainy. Is it spoiled?",
        a: (
          <p>
            No &mdash; that&rsquo;s crystallisation, a natural process in real honey,
            especially in cooler weather. To make it runny again, stand the closed jar in
            warm (not boiling) water for 10&ndash;15 minutes and stir.
          </p>
        ),
      },
      {
        q: "How should I store honey, and how long does it last?",
        a: (
          <p>
            Keep the lid tightly closed and store the jar in a cool, dry place away from
            direct sunlight. There&rsquo;s no need to refrigerate. Always use a clean, dry
            spoon. The best-before date is printed on every jar.
          </p>
        ),
      },
      {
        q: "Can children have honey?",
        a: (
          <p>
            Honey should not be given to infants under 12 months of age. For older children
            and adults it&rsquo;s a wonderful everyday food.
          </p>
        ),
      },
    ],
  },
  {
    id: "orders",
    title: "Orders & payment",
    items: [
      {
        q: "How do I place an order?",
        a: (
          <p>
            Choose your honey and size on the <Link href="/shop">Shop page</Link>,
            add it to your cart and check out. You don&rsquo;t need an account &mdash; you can
            order as a guest.
          </p>
        ),
      },
      {
        q: "Which payment methods do you accept?",
        a: (
          <p>
            UPI, debit and credit cards, and net banking, processed securely by Razorpay.
            Cash on Delivery is available on orders up to ₹5,000 for serviceable pin codes.
          </p>
        ),
      },
      {
        q: "Is there a limit on how many jars I can order?",
        a: (
          <p>
            You can order up to 10 of each product online. For larger quantities, please{" "}
            <Link href="/contact">get in touch</Link> or see{" "}
            <Link href="/gifting/corporate">corporate gifting</Link>.
          </p>
        ),
      },
      {
        q: "How do I use a coupon code?",
        a: <p>Enter your code at checkout and the discount is applied to your total before you pay.</p>,
      },
      {
        q: "Can I change or cancel my order?",
        a: (
          <p>
            Yes, as long as it hasn&rsquo;t been dispatched yet. Call us on{" "}
            <a href={contact.tel}>{contact.phone}</a> as soon as possible with your order number.
          </p>
        ),
      },
      {
        q: "Will I get a GST invoice?",
        a: <p>Yes. A tax invoice is issued for every order.</p>,
      },
    ],
  },
  {
    id: "delivery",
    title: "Shipping & delivery",
    items: [
      {
        q: "How much does delivery cost?",
        a: (
          <p>
            Standard delivery is ₹99 per order, and <strong>free on orders above ₹1,500</strong>.
          </p>
        ),
      },
      {
        q: "How long will delivery take?",
        a: (
          <p>
            Orders are usually dispatched within 4&ndash;5 working days. After dispatch,
            delivery takes 3&ndash;7 working days, depending on your location.
          </p>
        ),
      },
      {
        q: "Do you deliver across India?",
        a: (
          <p>
            Yes, we deliver to most pin codes in India. You can check your pin code at
            checkout.
          </p>
        ),
      },
      {
        q: "How can I track my order?",
        a: (
          <p>
            Sign in on <Link href="/orders">My orders</Link> with the email or phone number you
            used at checkout to see your orders and their status.
          </p>
        ),
      },
    ],
  },
  {
    id: "returns",
    title: "Returns & refunds",
    items: [
      {
        q: "My jar arrived broken or leaking. What do I do?",
        a: (
          <p>
            We&rsquo;re sorry! Please contact us within 48 hours of delivery with your order
            number and a photo of the parcel and the jar. We&rsquo;ll send a replacement or a
            full refund. See <Link href="/shipping-returns">Shipping &amp; returns</Link>.
          </p>
        ),
      },
      {
        q: "Can I return honey I don’t like?",
        a: (
          <p>
            As honey is a food product, we can&rsquo;t accept returns of opened jars. If
            something is wrong with your order, please tell us &mdash; we&rsquo;ll always try to
            make it right.
          </p>
        ),
      },
      {
        q: "When will I get my refund?",
        a: (
          <p>
            Once approved, refunds go back to your original payment method within 5&ndash;7
            working days. For Cash on Delivery orders, we refund to your bank account or UPI.
          </p>
        ),
      },
    ],
  },
  {
    id: "gifting",
    title: "Gifting",
    items: [
      {
        q: "Do you offer gift packs?",
        a: (
          <p>
            Yes &mdash; ready gift packs are on the <Link href="/shop#gift-packs">Shop page</Link>,
            with combinations of our four honeys.
          </p>
        ),
      },
      {
        q: "Do you do corporate or bulk gifting?",
        a: (
          <p>
            We do. Tell us your quantity, occasion and timeline on our{" "}
            <Link href="/gifting/corporate">corporate gifting</Link> page, or call{" "}
            <a href={contact.tel}>{contact.phone}</a>, and we&rsquo;ll send a proposal.
          </p>
        ),
      },
    ],
  },
];

export default function FaqPage() {
  return (
    <InfoShell
      eyebrow="Help"
      title="Frequently asked questions"
      intro="Everything you might want to know about our honey, your order and delivery. Can’t find your answer? We’re a call away."
    >
      <nav className="dn-faq__chips" aria-label="FAQ topics">
        {groups.map((g) => (
          <a key={g.id} href={`#${g.id}`} className="dn-faq__chip">
            {g.title}
          </a>
        ))}
      </nav>

      {groups.map((g) => (
        <section key={g.id} id={g.id} className="dn-faq__group" aria-labelledby={`${g.id}-title`}>
          <h2 id={`${g.id}-title`} className="dn-faq__group-title">
            {g.title}
          </h2>
          {g.items.map((item) => (
            <details key={item.q} className="dn-faq__item">
              <summary className="dn-faq__q">
                {item.q}
                <span className="dn-faq__icon" aria-hidden="true" />
              </summary>
              <div className="dn-faq__a dn-info__prose">{item.a}</div>
            </details>
          ))}
        </section>
      ))}
    </InfoShell>
  );
}
