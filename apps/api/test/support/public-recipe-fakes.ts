import type {
  PublicRecipe,
  PublicRecipeFilter,
  PublicRecipes,
} from '../../src/recipes/application/ports/public-recipes.js';

/** Those that were published, in memory. What it was asked for stays in `asked`. */
export function fakePublicRecipes(
  recipes: readonly PublicRecipe[] = [],
  next: string | null = null,
): PublicRecipes & { asked: PublicRecipeFilter[] } {
  const asked: PublicRecipeFilter[] = [];
  return {
    asked,
    list: (filter) => {
      asked.push(filter);
      return Promise.resolve({ recipes, next });
    },
    find: (id) => Promise.resolve(recipes.find((recipe) => recipe.id === id)),
    countOf: (alias) => Promise.resolve(recipes.filter((recipe) => recipe.alias === alias).length),
  };
}
