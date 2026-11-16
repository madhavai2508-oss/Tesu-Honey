import type { Metadata } from "next";
import Link from "next/link";
import { Clock, Mail, MapPin, Phone } from "lucide-react";

import { InfoShell } from "../components/info/InfoPage";
import { contact } from "../footer-content";

export const metadata: Metadata = {
  title: "Contact Us",
  description: `Call Dihat on ${contact.phone} for orders, delivery and gifting enquiries.`,
  alternates: { canonical: "https://dihat.in/contact" },
};

const mapUrl =
  "https://www.google.com/maps/search/?api=1&query=" +
  encodeURIComponent(`Dihat Honey, ${contact.address.join(" ")}, India`);

export default function ContactPage() {
  return (
    <InfoShell
      eyebrow="Contact"
      title="We’d love to hear from you"
      intro="Questions about an order, delivery, our honey or a gift? Call us during office hours — a real person from our team will help."
    >
      <div className="dn-contact__grid">
        <div className="dn-contact__card">
          <Phone strokeWidth={1.4} aria-hidden="true" />
          <p className="dn-contact__label">Customer support &amp; enquiries</p>
          <a className="dn-contact__value" href={contact.tel}>
            {contact.phone}
          </a>
          <p className="dn-contact__note">Orders, delivery, returns, and bulk or corporate enquiries.</p>
        </div>

        <div className="dn-contact__card">
          <Mail strokeWidth={1.4} aria-hidden="true" />
          <p className="dn-contact__label">Email</p>
          <a className="dn-contact__value" href="mailto:sales@dihat.in">
            sales@dihat.in
          </a>
          <p className="dn-contact__note">Write to us any time. Please include your order number if you have one.</p>
        </div>

        <div className="dn-contact__card">
          <Clock strokeWidth={1.4} aria-hidden="true" />
          <p className="dn-contact__label">Hours</p>
          <p className="dn-contact__value">Monday to Saturday</p>
          <p className="dn-contact__note">During office hours. Closed on Sundays and public holidays.</p>
        </div>

        <div className="dn-contact__card">
          <MapPin strokeWidth={1.4} aria-hidden="true" />
          <p className="dn-contact__label">Office</p>
          <address className="dn-contact__note" style={{ fontStyle: "normal" }}>
            <strong style={{ color: "var(--dn-hero-ink)" }}>Dihat Honey</strong>
            {contact.address.map((line) => (
              <span key={line} style={{ display: "block" }}>
                {line}
              </span>
            ))}
          </address>
          <p className="dn-contact__note">
            <a href={mapUrl} target="_blank" rel="noopener noreferrer">
              Open in Google Maps
            </a>
          </p>
        </div>
      </div>

      <section className="dn-contact__topics dn-info__prose" aria-label="Quick help">
        <p>
          <strong>Looking for a quick answer?</strong> Our <Link href="/faq">FAQ</Link> covers
          payment, delivery and storage. For damaged parcels or refunds, see{" "}
          <Link href="/shipping-returns">Shipping &amp; returns</Link>. Planning gifts for a
          team or clients? Visit <Link href="/gifting/corporate">corporate gifting</Link>.
        </p>
      </section>
    </InfoShell>
  );
}
