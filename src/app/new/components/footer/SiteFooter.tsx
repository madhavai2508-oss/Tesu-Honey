import Image from "next/image";
import { Mail, Phone } from "lucide-react";
import { InstagramIcon, FacebookIcon } from "../../illustrations/ValueIcons";
import { brandName, brandTagline } from "../../landing-content";
import { footerBrand, contact, footerNav, footerBottom, legal } from "../../footer-content";
import { socialProfiles } from "../../seo";

/**
 * The site footer: brand and contact on the left, three link columns, a hairline, then the
 * legal line. Every size and font comes from the shared type tokens in theme.css
 * (`--dn-fs-*`, Inter). The footer has no headline, so the serif (Cormorant) is not used.
 */

function FooterNavGroup({
  title,
  links,
}: {
  title: string;
  links: readonly { label: string; href: string }[];
}) {
  return (
    <nav aria-label={title}>
      <p className="dn-ft__title">{title}</p>
      <ul className="dn-ft__list">
        {links.map((l) => (
          <li key={l.label}>
            <a href={l.href} className="dn-foot-link dn-ft__link">
              {l.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function FooterBrand() {
  // An icon appears only for a real profile URL; nothing is shown for a placeholder.
  const instagram = socialProfiles.find((u) => u.includes("instagram.com"));
  const facebook = socialProfiles.find((u) => u.includes("facebook.com"));

  return (
    <div>
      <Image
        src="/images/dihat-logo-v2.png"
        alt={`${brandName} — ${brandTagline}`}
        width={1600}
        height={620}
        sizes="150px"
        className="h-auto w-[clamp(105px,9.5vw,150px)]"
      />

      <p className="dn-ft__about">{footerBrand.description}</p>

      <div className="dn-ft__contact">
        <p className="dn-ft__title">{contact.label}</p>
        <a href={contact.tel} className="dn-foot-link dn-ft__contact-link">
          <Phone strokeWidth={1.5} className="size-4" aria-hidden />
          {contact.phone}
        </a>
        <a href={footerBrand.email} className="dn-foot-link dn-ft__contact-link">
          <Mail strokeWidth={1.5} className="size-4" aria-hidden />
          {footerBrand.emailLabel}
        </a>
        <p className="dn-ft__small">{contact.hours}</p>
        <address className="dn-ft__small">
          {contact.address.map((line) => (
            <span key={line} className="block">
              {line}
            </span>
          ))}
        </address>
      </div>

      {(instagram || facebook) && (
        <div className="dn-ft__social">
          {instagram && (
            <a href={instagram} aria-label="Instagram" rel="noopener" target="_blank">
              <InstagramIcon className="size-5" />
            </a>
          )}
          {facebook && (
            <a href={facebook} aria-label="Facebook" rel="noopener" target="_blank">
              <FacebookIcon className="size-5" />
            </a>
          )}
        </div>
      )}
    </div>
  );
}

export function SiteFooter() {
  return (
    <footer className="dn-ft">
      <div className="dn-ft__wrap">
        <div className="dn-footer-grid">
          <FooterBrand />
          {footerNav.map((group) => (
            <FooterNavGroup key={group.title} title={group.title} links={group.links} />
          ))}
        </div>

        <div className="dn-ft__bottom">
          <p>{footerBottom.copyright()}</p>
          <p>
            Sold by {legal.seller} · <span className="whitespace-nowrap">FSSAI Lic. No. {legal.fssai}</span>
          </p>
        </div>
      </div>
    </footer>
  );
}
