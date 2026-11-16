import Link from "next/link";

import { brand, contact, nav, socials } from "@/content/site";
import { Container, Section } from "@/components/section";

/**
 * Hester ka footer: brand-colour background, brand naam H4 mein,
 * address, phone aur social links. Bas itna hi.
 */
export function SiteFooter() {
  const visibleSocials = socials.filter(
    (s) => s.href && !s.href.startsWith("TODO"),
  );

  return (
    // Background sirf white. (Hester ka footer brand-colour block tha —
    // wapas chahiye to theme="bright" kar do, aur kuch nahi badlega.)
    <Section
      theme="white"
      height="small"
      className="mt-auto border-t border-black/10"
    >
      <Container>
        <div className="flex flex-col gap-10 md:flex-row md:justify-between">
          <div>
            <h4 className="text-h4">{brand.name}</h4>
            <address className="mt-4 text-body-sm not-italic">
              {contact.addressLines.map((line) => (
                <span key={line} className="block">
                  {line}
                </span>
              ))}
              <span className="mt-4 block">{contact.phone}</span>
              <a href={`mailto:${contact.email}`} className="block underline-offset-4 hover:underline">
                {contact.email}
              </a>
            </address>
          </div>

          <nav className="flex flex-col gap-2 text-body-sm">
            {nav.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="underline-offset-4 hover:underline"
              >
                {item.label}
              </Link>
            ))}
          </nav>

          {visibleSocials.length > 0 && (
            <nav className="flex flex-col gap-2 text-body-sm">
              {visibleSocials.map((s) => (
                <a
                  key={s.label}
                  href={s.href}
                  target="_blank"
                  rel="noreferrer"
                  className="underline-offset-4 hover:underline"
                >
                  {s.label}
                </a>
              ))}
            </nav>
          )}
        </div>

        <p className="mt-16 text-body-sm opacity-70">
          © {new Date().getFullYear()} {brand.name}
        </p>
      </Container>
    </Section>
  );
}
