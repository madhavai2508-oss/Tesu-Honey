import { Hero } from "./components/hero/Hero";
import { HoneyCollection } from "./components/HoneyCollection";
import { StoryStrip } from "./components/StoryStrip";
import { GiftBanner } from "./components/GiftBanner";
import { Footer } from "./components/Footer";
import { Reveal } from "./components/Reveal";

/**
 * Hero ko Reveal se NAHI lapeta — wo load hote hi viewport mein hai.
 * Reveal sirf un sections ke liye jo user SCROLL karke dekhta hai.
 *
 * Hero apna header khud rakhta hai (`components/hero/HeroHeader`),
 * isliye yahan alag `<Nav />` nahi hai — warna do header ho jaate.
 * `Nav.tsx` abhi bhi maujood hai aur product pages use karte hain.
 *
 * Purane components jo ab use nahi hote par disk pe hain:
 * `RuralHero`, `Hero` (purana), `ValueStrip`, `VarietyShowcase`,
 * `GiftCTA` — kuch bhi delete nahi kiya.
 */
export default function NewHomePage() {
  return (
    <>
      <Hero />
      <Reveal>
        <HoneyCollection />
      </Reveal>
      <Reveal>
        <StoryStrip />
      </Reveal>
      <Reveal>
        <GiftBanner />
      </Reveal>
      <Reveal>
        <Footer />
      </Reveal>
    </>
  );
}
