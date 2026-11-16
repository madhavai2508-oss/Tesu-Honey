import type { Metadata } from "next";

import { InfoShell, PolicySections, type InfoSection } from "../components/info/InfoPage";
import { contact } from "../footer-content";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "What personal information Dihat collects, why, and how we protect it.",
  alternates: { canonical: "https://dihat.in/privacy" },
};

/* Interim policy — final karne se pehle legal review chahiye. */
const sections: InfoSection[] = [
  {
    id: "collect",
    heading: "What we collect",
    body: (
      <>
        <p>We only collect what we need to run the shop:</p>
        <ul>
          <li><strong>Order details</strong> &mdash; name, phone number, email, and delivery and billing address.</li>
          <li><strong>Account details</strong> &mdash; if you sign in to view your orders.</li>
          <li><strong>Enquiries</strong> &mdash; details you share through our gifting or contact forms.</li>
          <li><strong>Technical data</strong> &mdash; basic device and browser information, and items saved in your cart.</li>
        </ul>
        <p>
          We <strong>never</strong> see or store your full card, UPI or bank details. Payments
          are handled by Razorpay under its own privacy policy.
        </p>
      </>
    ),
  },
  {
    id: "use",
    heading: "How we use it",
    body: (
      <ul>
        <li>To process, deliver and support your orders, and issue invoices.</li>
        <li>To contact you about your order or enquiry.</li>
        <li>To prevent fraud and keep the website secure.</li>
        <li>To send order updates on WhatsApp or SMS, only if you choose to receive them.</li>
        <li>To meet our legal, tax and accounting obligations.</li>
      </ul>
    ),
  },
  {
    id: "share",
    heading: "Who we share it with",
    body: (
      <>
        <p>
          We do <strong>not</strong> sell or rent your personal information. We share it only
          with the services that help us fulfil your order:
        </p>
        <ul>
          <li>Payment processing (Razorpay).</li>
          <li>Courier and delivery partners, to deliver your parcel.</li>
          <li>Hosting and IT providers that run our website.</li>
          <li>Government authorities, where required by law.</li>
        </ul>
      </>
    ),
  },
  {
    id: "cookies",
    heading: "Cookies & local storage",
    body: (
      <p>
        We use your browser&rsquo;s storage to remember your cart and keep you signed in. These
        are essential for the shop to work. You can clear them from your browser settings at
        any time.
      </p>
    ),
  },
  {
    id: "security",
    heading: "How we protect it",
    body: (
      <p>
        Your data is sent over encrypted (HTTPS) connections and stored on secured servers
        with restricted access. We keep it only as long as needed for the purposes above and
        to meet legal requirements, such as keeping tax records.
      </p>
    ),
  },
  {
    id: "rights",
    heading: "Your choices",
    body: (
      <p>
        You can ask us to see, correct or delete your personal information, or to stop sending
        you updates, by calling <a href={contact.tel}>{contact.phone}</a> or emailing{" "}
        <a href="mailto:sales@dihat.in">sales@dihat.in</a>. Some information may need to be kept
        where the law requires it.
      </p>
    ),
  },
  {
    id: "children",
    heading: "Children",
    body: <p>Our website is meant for adults. We do not knowingly collect information from children under 18.</p>,
  },
  {
    id: "changes",
    heading: "Changes to this policy",
    body: (
      <p>
        We may update this policy from time to time. The latest version will always be on this
        page, with the date it was last updated.
      </p>
    ),
  },
];

export default function PrivacyPage() {
  return (
    <InfoShell
      eyebrow="Legal"
      title="Privacy policy"
      intro="Your trust matters to us. Here’s what we collect, why, and how we look after it."
      updated="13 October 2026"
    >
      <PolicySections sections={sections} />
    </InfoShell>
  );
}
