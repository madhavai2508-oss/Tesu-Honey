import { Container, Section } from "@/components/section";
import { Media } from "@/components/media";
import { ResponsiveMedia } from "@/components/responsive-media";
import { HeroBanner } from "@/components/hero-banner";
import { ProductCard } from "@/components/product-card";
import { GiftingSection } from "@/components/gifting-section";
import { home } from "@/content/site";
import { api, safeRead } from "@/lib/api";

export default async function HomePage() {
  // Products database se. `home.featured.slugs` abhi bhi site.ts mein hai —
  // wo tay karta hai ki homepage pe kaunse aur kis order mein dikhein.
  //
  // safeRead: API na mile to homepage phir bhi khulta hai (hero, story,
  // gallery sab static hain) — bas products wala hissa chhup jaata hai.
  const products = await safeRead(api.products(), [], "Homepage products");

  const featured = home.featured.slugs
    .map((slug) => products.find((p) => p.slug === slug))
    .filter((p) => p !== undefined);

  return (
    <>
      {/* ── 1. HERO ─────────────────────────────────────────────
          Iske andar hi page ka asli <h1> hai. */}
      <HeroBanner />

      {/* ── 2. FEATURED PRODUCTS ────────────────────────────────
          Ek heading, ek line, chaar product. Bas.
          Products na aayein to poora section chhup jaata hai — khaali
          heading dikhane se behtar hai. */}
      {featured.length > 0 && (
        <Section theme="white" height="medium">
          <Container>
            <div className="mx-auto max-w-3xl text-center">
              <h2 className="text-h3">{home.featured.heading}</h2>
              <p className="mt-4 text-body">{home.featured.supportLine}</p>
            </div>

            {/* items-stretch: sab cards barabar height, taaki "Add to cart"
                ek hi line mein rahe chahe kisi card pe "Only 3 available"
                ho ya na ho */}
            <div className="mt-20 grid grid-cols-1 items-stretch gap-x-10 gap-y-16 sm:grid-cols-2 lg:grid-cols-4">
              {featured.map((product) => (
                <ProductCard key={product.slug} product={product} />
              ))}
            </div>
          </Container>
        </Section>
      )}

      {/* ── 3. GIFTING ──────────────────────────────────────────
          Products ke just neeche. Flavours chuno, combo ka pack dikhega. */}
      {products.length > 0 && <GiftingSection products={products} />}

      {/* ── 4. IMAGE BREAK ──────────────────────────────────────
          Sirf ek badi photo. Koi text nahi — yahi iska kaam hai. */}
      <ResponsiveMedia
        wide={home.imageBreak.wide}
        tall={home.imageBreak.tall}
        alt={home.imageBreak.alt}
        ratioClass="aspect-[941/1672] md:aspect-[1915/821]"
      />

      {/* ── 5. GALLERY ──────────────────────────────────────────
          Char photo, full-bleed, koi caption nahi. */}
      <Section theme="white" height="auto">
        <div className="grid grid-cols-2 gap-1 md:grid-cols-4">
          {home.gallery.map((item) => (
            <div key={item.image} className="relative aspect-square">
              <Media
                src={item.image}
                alt={item.alt}
                fill
                sizes="(min-width: 768px) 25vw, 50vw"
              />
            </div>
          ))}
        </div>
      </Section>
    </>
  );
}
