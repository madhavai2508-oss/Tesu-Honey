import { giftingNav, headerCta } from "../gifting-content";
import { PlanButton } from "./PlanButton";

/**
 * The gifting page's own chapters, in a slim strip right under the shared site header
 * (which replaced the separate gifting header). Plain anchors: the page sections carry
 * `scroll-margin-top` for the header plus this strip.
 */
export function GiftingSubnav() {
  return (
    <div className="dg-subnav">
      <div className="dg-subnav__inner">
        <nav className="dg-subnav__links" aria-label="Corporate gifting sections">
          {giftingNav.map((item) => (
            <a key={item.href} href={item.href} className="dg-subnav__link">
              {item.label}
            </a>
          ))}
        </nav>
        <PlanButton label={headerCta} source="header" block={false} arrow={false} className="dg-subnav__cta" />
      </div>
    </div>
  );
}
