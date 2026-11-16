import { Hero } from "./components/hero/Hero";
import { HoneyShowcase } from "./components/honeys/HoneyShowcase";
import { HoneyAbout } from "./components/honeys/HoneyAbout";
import { SiteFooter } from "./components/footer/SiteFooter";
import { HashScroller } from "./components/nav/HashScroller";

/**
 * The home page: the hero, then the four honeys DESCRIBED (taste, bloom, jar sizes; no price and no
 * cart button), then the closing links. Buying is on /shop. The honeys and the gift packs used to be
 * sold from here; they moved to the Shop page.
 *
 * The hero carries its own header (the shared bar), so there is no separate `<Nav />`.
 */
export default function NewHomePage() {
  return (
    <>
      {/* Arriving at `/#our-honeys`, from another page or by opening the link cold,
          has to land on the section. Neither case is handled by the browser on its
          own; see the component. */}
      <HashScroller />

      <main>
        <Hero />
        {/* The honeys are described here, not sold: buying is on /shop. */}
        <HoneyShowcase />
        <HoneyAbout />
      </main>
      <SiteFooter />
    </>
  );
}
