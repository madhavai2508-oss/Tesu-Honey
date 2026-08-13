import { Mail } from "lucide-react";
import { InstagramIcon, FacebookIcon } from "../illustrations/ValueIcons";
import { FooterColumn } from "./FooterColumn";
import { HiveIllustration } from "../illustrations/HiveIllustration";
import {
  brandName,
  brandTagline,
  footerBrand,
  footerSections,
} from "../landing-content";

/**
 * Footer — chaar column + daayein bada hive ka drawing.
 *
 * Jaan-bujh ke chhota rakha hai (~140–160px content), aur banner ke
 * aur iske beech koi moti divider line NAHI — sirf spacing dono ko
 * alag karti hai (reference ka apna niyam).
 *
 * Layout asymmetric hai: brand column sabse chaudi, phir teen link
 * columns, phir hive. Sab kuch vertically center NAHI kiya — headings
 * ek hi line se shuru hote hain, aur hive thoda upar tak jaata hai.
 *
 * Mobile: brand upar, phir link columns 2-column grid mein, aur hive
 * neeche-daayein — chhupaya nahi jaata.
 */
export function Footer() {
  return (
    <footer style={{ fontFamily: "var(--dn-font-display)" }}>
      <div
        className="mx-auto"
        style={{
          width: "calc(100% - 8vw)",
          maxWidth: 1500,
          paddingBottom: "clamp(16px, 2vw, 26px)",
        }}
      >
        <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-[1.6fr_0.8fr_0.9fr_1fr_1.3fr] md:gap-x-4">
          {/* ---- Brand column ---- */}
          <div className="col-span-2 md:col-span-1">
            <p
              className="lowercase"
              style={{
                fontSize: "clamp(26px, 2.3vw, 34px)",
                fontWeight: 600,
                lineHeight: 1,
                color: "var(--dn-ink)",
              }}
            >
              {brandName}
            </p>
            <p
              className="mt-[3px] lowercase"
              style={{ fontSize: "clamp(8px, 0.68vw, 10px)", letterSpacing: "0.02em", color: "var(--dn-ink)", opacity: 0.85 }}
            >
              {brandTagline}
            </p>

            <p
              className="mt-[10px]"
              style={{
                fontSize: "clamp(10.5px, 0.8vw, 12px)",
                lineHeight: 1.45,
                color: "var(--dn-ink-muted)",
                maxWidth: 220,
              }}
            >
              {footerBrand.description.map((l) => (
                <span key={l} className="block">
                  {l}
                </span>
              ))}
            </p>

            {/* Social — koi gol background nahi, sirf patli lakeer wale icons */}
            <div className="mt-[14px] flex items-center gap-[16px]">
              <a href={footerBrand.instagram} aria-label="Instagram" className="opacity-70 transition-opacity hover:opacity-100" style={{ color: "var(--dn-ink)" }}>
                <InstagramIcon className="size-[15px]" />
              </a>
              <a href={footerBrand.facebook} aria-label="Facebook" className="opacity-70 transition-opacity hover:opacity-100" style={{ color: "var(--dn-ink)" }}>
                <FacebookIcon className="size-[15px]" />
              </a>
              <a href={footerBrand.email} aria-label="Email" className="opacity-70 transition-opacity hover:opacity-100" style={{ color: "var(--dn-ink)" }}>
                <Mail strokeWidth={1.3} className="size-[15px]" />
              </a>
            </div>
          </div>

          {/* ---- Link columns ---- */}
          {footerSections.map((s) => (
            <FooterColumn key={s.title} title={s.title} links={s.links} />
          ))}

          {/* ---- Hive ----
              Neeche anchored, thoda daayein — footer ka bada visual
              feature hai, chhota icon nahi. */}
          <div className="col-span-2 flex justify-end self-end md:col-span-1">
            <HiveIllustration className="h-[clamp(120px,11vw,158px)] w-auto" />
          </div>
        </div>
      </div>
    </footer>
  );
}
