import { Container } from "@/components/section";
import { ResponsiveMedia } from "@/components/responsive-media";
import { ButtonLink } from "@/components/ui/button-link";
import { home } from "@/content/site";

/**
 * Homepage ka hero: photo, aur uske neeche heading + button.
 *
 * Photo mein koi text ya button chhapa hua NAHI hai — sab kuch asli HTML
 * text hai. Isliye Google use padh leta hai, screen readers bol dete hain,
 * aur copy badalni ho to sirf `site.ts` mein ek line badalni hai, nayi
 * photo banwani nahi padti.
 *
 * Desktop pe chaudi (16:9) aur mobile pe lambi (9:16) photo aati hai;
 * browser `<picture>` se sirf ek hi download karta hai.
 */
export function HeroBanner() {
  const { hero } = home;

  return (
    <section>
      <ResponsiveMedia
        wide={hero.wide}
        tall={hero.tall}
        alt={hero.alt}
        priority
        ratioClass="aspect-[941/1672] md:aspect-[1672/941]"
      />

      <Container className="py-14 text-center md:py-20">
        <p className="text-meta opacity-60">{hero.eyebrow}</p>
        <h1 className="mt-3 text-h2">{hero.heading}</h1>
        <p className="mx-auto mt-4 max-w-xl text-body">{hero.line}</p>
        <ButtonLink href={hero.href} className="mt-8 inline-flex">
          {hero.ctaLabel}
        </ButtonLink>
      </Container>
    </section>
  );
}
