import type {
  PublicRecipe,
  PublicRecipeFilter,
  PublicRecipes,
} from '../../src/recipes/application/ports/public-recipes.js';

/** Those that were published, in memory. What it was asked for stays in `asked`, and to count, in `counted`. */
export function fakePublicRecipes(
  recipes: readonly PublicRecipe[] = [],
  next: string | null = null,
  total?: number,
  collectors: readonly string[] = [],
): PublicRecipes & { asked: PublicRecipeFilter[]; counted: PublicRecipeFilter[] } {
  const asked: PublicRecipeFilter[] = [];
  const counted: PublicRecipeFilter[] = [];
  return {
    asked,
    counted,
    list: (filter) => {
      asked.push(filter);
      return Promise.resolve({ recipes, next });
    },
    hasCollections: (alias) => Promise.resolve(collectors.includes(alias)),
    find: (id) => Promise.resolve(recipes.find((recipe) => recipe.id === id)),
    count: (filter) => {
      counted.push(filter);
      const { alias } = filter;
      const found = recipes.filter((recipe) => alias === undefined || recipe.alias === alias);
      return Promise.resolve(total ?? found.length);
    },
  };
}
