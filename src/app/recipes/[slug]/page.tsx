import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { Container, Section } from "@/components/section";
import { Media } from "@/components/media";
import { getRecipe, recipes } from "@/content/recipes";
import { features } from "@/content/site";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  // Recipes abhi hidden hain — koi page generate nahi hota
  if (!features.recipes) return [];
  return recipes.map((r) => ({ slug: r.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const recipe = getRecipe(slug);
  if (!recipe) return {};
  return { title: recipe.title, description: recipe.excerpt };
}

export default async function RecipePage({ params }: Params) {
  if (!features.recipes) notFound();

  const { slug } = await params;
  const recipe = getRecipe(slug);
  if (!recipe) notFound();

  return (
    <>
      <Section theme="white" height="medium">
        <Container>
          <div className="mx-auto max-w-3xl text-center">
            {recipe.meta && (
              <p className="text-meta opacity-60">{recipe.meta}</p>
            )}
            <h1 className="mt-4 text-h2">{recipe.title}</h1>
            <p className="mt-6 text-body-lg">{recipe.excerpt}</p>
          </div>
        </Container>
      </Section>

      <Section theme="white" height="auto">
        <div className="relative aspect-[21/9] w-full">
          <Media src={recipe.image} alt={recipe.title} fill sizes="100vw" priority />
        </div>
      </Section>

      <Section theme="white" height="medium">
        <Container>
          <div className="mx-auto grid max-w-4xl grid-cols-1 gap-16 md:grid-cols-[1fr_1.6fr]">
            <div>
              <h2 className="text-h4">Ingredients</h2>
              <ul className="mt-6 space-y-3 text-body">
                {recipe.ingredients.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>

            <div>
              <h2 className="text-h4">Method</h2>
              <ol className="mt-6 space-y-6 text-body">
                {recipe.steps.map((step, i) => (
                  <li key={step} className="flex gap-6">
                    <span className="text-meta opacity-40 tabular-nums">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>
            </div>
          </div>
        </Container>
      </Section>
    </>
  );
}
