import type { Metadata } from "next";
import { social } from "../../seo";
import { BrandSection } from "../components/BrandSection";
import { FaqSection, FinalCtaSection, GiftingFooter } from "../components/ClosingSections";
import { EventRibbon } from "../components/EventRibbon";
import { ExperienceSection } from "../components/ExperienceSection";
import { GiftingFormProvider } from "../components/form/FormProvider";
import { RequirementForm } from "../components/form/RequirementForm";
import { FormatsSection } from "../components/FormatsSection";
import { GiftingSubnav } from "../components/GiftingSubnav";
import { Nav } from "../../components/Nav";
import { GiftingMotion } from "../components/GiftingMotion";
import { Hero } from "../components/Hero";
import { PersonalizationSection } from "../components/PersonalizationSection";
import { ProblemSection } from "../components/ProblemSection";
import { ProcessSection } from "../components/ProcessSection";
import { PlanAutoOpen } from "../components/PlanAutoOpen";
import { StickyCta } from "../components/StickyCta";
import { StoryMotion } from "../components/StoryMotion";
import { TrustSection } from "../components/TrustSection";

/**
 * ─────────────────────────────────────────────────────────────
 *  /gifting/corporate — DIHAT CORPORATE GIFTING, A STORY IN PICTURES
 *  (one of the options on the /gifting hub; QR and campaign visits to /gifting land here)
 * ─────────────────────────────────────────────────────────────
 *  The blueprint's belief sequence, told as chapters in dihat.in's own
 *  type, colour and artwork:
 *
 *    Recognition → New belief → Emotional meaning → Product desire
 *    → Trust → Practical fit → Low-risk action
 *
 *    Hero  The outcome              04  Gift formats
 *    01    The problem, the reframe 05  Personalization
 *    02    Why Dihat (honey tree)   06  Trust and authority
 *    03    The gifting experience   07  One conversation
 *    FAQs, then the final ask.
 *
 *  The seven beats the blueprint forbids removing — outcome, problem,
 *  reframe, brand meaning, category thought, authority, action — are all
 *  here. Read this list before moving anything.
 *
 *  All copy and image choices live in `gifting-content.ts`; the form in
 *  `form-content.ts`; routing in `lead-routing.ts`. Nothing here holds text.
 * ─────────────────────────────────────────────────────────────
 */
export const metadata: Metadata = {
  title: "Corporate Honey Gifts: Diwali & Festive Boxes",
  description:
    "Premium honey gifts rooted in rural India, thoughtfully created for clients, partners and teams who matter.",
  alternates: { canonical: "https://dihat.in/gifting/corporate" },
  ...social("/gifting/corporate", "gifting", "Corporate honey gift boxes from Dihat"),
};

export default function GiftingPage() {
  return (
    <GiftingFormProvider>
      <div className="dg">
        {/* Only when the visit carries a campaign parameter */}
        <EventRibbon />
        <Nav />
        <GiftingSubnav />

        <main>
          <Hero />
          <ProblemSection />
          <BrandSection />
          <ExperienceSection />
          <FormatsSection />
          <PersonalizationSection />
          <TrustSection />
          <ProcessSection />
          <FaqSection />
          <FinalCtaSection />
        </main>

        <GiftingFooter />
        <StickyCta />
        <StoryMotion />
        <GiftingMotion />

        {/* Mounted once, opened by every CTA through the provider. */}
        <RequirementForm />
        <PlanAutoOpen />
      </div>
    </GiftingFormProvider>
  );
}
