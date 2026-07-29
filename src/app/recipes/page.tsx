import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { Container, Section } from "@/components/section";
import { Media } from "@/components/media";
import { features, recipesPage } from "@/content/site";
import { recipes } from "@/content/recipes";

export const metadata: Metadata = {
  title: recipesPage.heading,
};

export default function RecipesPage() {
  // Abhi hidden hai. `features.recipes` ko true karte hi wapas live ho jaayega.
  if (!features.recipes) notFound();

  return (
    <Section theme="white" height="medium">
      <Container>
        <h1 className="text-h3">{recipesPage.heading}</h1>
        {recipesPage.intro && (
          <p className="mt-4 max-w-2xl text-body">{recipesPage.intro}</p>
        )}

        <div className="mt-20 grid grid-cols-1 gap-x-10 gap-y-16 sm:grid-cols-2 lg:grid-cols-3">
          {recipes.map((recipe) => (
            <article key={recipe.slug}>
              <Link
                href={`/recipes/${recipe.slug}`}
                className="relative block aspect-[4/3] w-full overflow-hidden"
              >
                <Media
                  src={recipe.image}
                  alt={recipe.title}
                  fill
                  sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
                />
              </Link>

              {recipe.meta && (
                <p className="mt-6 text-meta opacity-60">{recipe.meta}</p>
              )}
              <h2 className="mt-2 text-h4">
                <Link href={`/recipes/${recipe.slug}`}>{recipe.title}</Link>
              </h2>
              <p className="mt-2 text-body-sm opacity-70">{recipe.excerpt}</p>
            </article>
          ))}
        </div>
      </Container>
    </Section>
  );
}
