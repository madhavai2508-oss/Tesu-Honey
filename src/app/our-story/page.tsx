import type { Metadata } from "next";

import { Container, Section } from "@/components/section";
import { ResponsiveMedia } from "@/components/responsive-media";
import { ButtonLink } from "@/components/ui/button-link";
import { story } from "@/content/site";

export const metadata: Metadata = {
  title: story.heading,
};

/**
 * Our Story ka dhaancha:
 *   heading + do bade paragraph
 *   → label ke chaar claims ek line mein
 *   → full-bleed photo
 *   → ek bada statement vaakya (heading ke size mein, par hai vaakya)
 *   → closing paragraph + Shop ka link
 */
export default function OurStoryPage() {
  return (
    <>
      <Section theme="white" height="medium">
        <Container>
          <div className="max-w-3xl">
            <h1 className="text-h3">{story.heading}</h1>
            {story.intro.map((para) => (
              <p key={para} className="mt-8 text-body-lg">
                {para}
              </p>
            ))}
          </div>

          {/* Label ke claims — koi icon nahi, sirf text aur hairlines */}
          <ul className="mt-20 grid grid-cols-2 border-t border-black/10 md:grid-cols-4">
            {story.facts.map((fact) => (
              <li
                key={fact}
                className="border-b border-black/10 py-6 text-meta md:border-b-0 md:border-r md:last:border-r-0 md:pr-6"
              >
                {fact}
              </li>
            ))}
          </ul>
        </Container>
      </Section>

      <ResponsiveMedia
        wide={story.imageWide}
        tall={story.imageTall}
        alt={story.imageAlt}
        ratioClass="aspect-[941/1672] md:aspect-[1672/941]"
      />

      <Section theme="white" height="medium">
        <Container>
          <div className="max-w-4xl">
            {/* Ye heading nahi, ek vaakya hai — bas bade size mein */}
            <p className="text-h3 font-medium">{story.statement}</p>
            <p className="mt-10 max-w-3xl text-body-lg">{story.closing}</p>
            <ButtonLink href="/shop" className="mt-12 inline-flex">
              Shop the honey
            </ButtonLink>
          </div>
        </Container>
      </Section>
    </>
  );
}
