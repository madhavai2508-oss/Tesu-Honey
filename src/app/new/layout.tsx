import type { Metadata } from "next";
import "./theme.css";
import "./shop.css";
import "./catalog.css";
import "./cart.css";
import "./suggest.css";
import "./checkout.css";
import "./orders.css";
import "./info.css";
import "./blog.css";
import "./about.css";
import "./story.css";
import "./honey-page.css";
import "./guide.css";
import "./gift-box.css";
import "./gifts.css";
import { newFontVars } from "./fonts";
import { ChunkReloader } from "./components/ChunkReloader";
import { FloatingCart } from "./components/nav/FloatingCart";
import { JsonLd } from "./components/seo/JsonLd";
import { organizationLd, websiteLd } from "./seo";

/**
 * /new ka apna chhota "root" — asli root layout (`<html>`/`<body>`) ko
 * haath nahi lagaya, bas apne fonts aur design tokens is subtree mein
 * daal diye. `StorefrontChrome` isko pehle se hi bypass karta hai
 * (dekho `storefront-chrome.tsx`), isliye purana header/footer yahan
 * nahi aata — is layout ki apni nav aur footer honge.
 */
export const metadata: Metadata = {
  // The home page. `absolute` skips the " | Dihat" template: the brand is already in it.
  title: { absolute: "Dihat Honey — Pure Natural Honey from Rural India" },
  description:
    "Buy pure natural honey online. Single-origin Tulsi, Acacia, Multifloral and Barseem honey from Dihat's own apiaries in rural India. No added sugar, packed in glass.",

  /*
     `robots: { index: false }` yahan se HAT gaya hai.

     Wo tab sahi tha jab ye redesign ek sandbox tha aur asli dukaan
     kahin aur chalti thi — us waqt do jagah ek hi saamaan bikta
     dikhta, aur search engine ko duplicate milta. Ab yahi dukaan hai
     aur yahan asli paisa liya jaa raha hai; apni hi dukaan ko chhupa
     ke rakhna ab galti hai, ehtiyat nahi.

     Admin ka apna layout alag hai aur wo noindex hi rehta hai — usse
     kabhi search mein nahi aana chahiye.
  */
  alternates: { canonical: "https://dihat.in" },
};

export default function NewLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className={`dihat-new ${newFontVars} min-h-screen`}>
      {/* Rescues a page whose scripts never arrived — the "buttons do
          nothing" failure. In the layout so it covers every route. */}
      <ChunkReloader />
      {/* Who the business is, for every page: the organisation and the website */}
      <JsonLd data={[organizationLd, websiteLd]} />
      {children}
      <FloatingCart />
    </div>
  );
}
