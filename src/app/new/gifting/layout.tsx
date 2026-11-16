import type { Viewport } from "next";
import "./gifting.css";
import "./gifting-polish.css";
import "./gifting-form.css";
import "./gifting-popup.css";
import "./hub.css";

/**
 * `/gifting` is the Gifting hub (the options: corporate, gift boxes, festive, weddings);
 * `/gifting/corporate` is the corporate gifting page and its enquiry flow. Each page sets its own
 * metadata. Both are served by the rewrite in `src/proxy.ts`. Fonts and the `--dn-*` tokens come from
 * the parent `new/layout.tsx`; this layout adds only the stylesheets.
 */

/* Most visitors arrive by QR scan on a phone. The theme colour matches the
   cream canvas so the browser chrome does not frame the page in white. */
export const viewport: Viewport = {
  themeColor: "#f4eade",
};

export default function GiftingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
