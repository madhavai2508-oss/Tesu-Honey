/**
 * ─────────────────────────────────────────────────────────────
 *  DIHAT — RECIPES
 * ─────────────────────────────────────────────────────────────
 *  Hester ke blog ki jagah yahan recipes hain.
 *  Nayi recipe add karne ke liye bas ek object daal do.
 * ─────────────────────────────────────────────────────────────
 */

export type Recipe = {
  slug: string;
  title: string;
  /** Card pe dikhne wali ek line */
  excerpt: string;
  image: string;
  /** "10 min", "Serves 4" jaisi chhoti details */
  meta?: string;
  ingredients: string[];
  /** Har step ek line */
  steps: string[];
};

export const recipes: Recipe[] = [
  {
    slug: "recipe-one",
    title: "TODO: First recipe",
    excerpt: "TODO: One line describing this recipe.",
    image: "/images/recipes/recipe-one.jpg",
    meta: "TODO: 20 min · Serves 2",
    ingredients: ["TODO: First ingredient", "TODO: Second ingredient"],
    steps: ["TODO: First step.", "TODO: Second step."],
  },
];

export function getRecipe(slug: string): Recipe | undefined {
  return recipes.find((r) => r.slug === slug);
}
