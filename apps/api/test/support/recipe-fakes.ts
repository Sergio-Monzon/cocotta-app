import type {
  RecipeRepository,
  RecipeToStore,
  StoredRecipe,
} from '../../src/recipes/application/ports/recipe-repository.js';

/** What the stand-in knows of the curated list: enough to link a line by its key. */
const LIST: Record<string, Pick<StoredRecipe['ingredients'][number], 'contains' | 'mayContain'>> = {
  leche: { contains: ['milk'], mayContain: [] },
  'harina de trigo': { contains: ['gluten'], mayContain: [] },
  'jamon cocido': { contains: [], mayContain: ['soybeans', 'milk'] },
  sal: { contains: [], mayContain: [] },
};

/** The recipes of each account in memory. It locks nothing: a race only shows on Postgres. */
export function fakeRecipeRepository() {
  const rows = new Map<string, { accountId: string; recipe: StoredRecipe }>();
  let created = 0;

  function stored(id: string, recipe: RecipeToStore): StoredRecipe {
    return {
      ...recipe,
      id,
      steps: [...recipe.steps],
      ingredients: recipe.ingredients.map(({ key, ...line }) => ({
        ...line,
        linked: key in LIST,
        contains: LIST[key]?.contains ?? [],
        mayContain: LIST[key]?.mayContain ?? [],
      })),
    };
  }
  const own = (accountId: string, id: string) => {
    const row = rows.get(id);
    return row?.accountId === accountId ? row.recipe : undefined;
  };

  const repository: RecipeRepository = {
    create: (accountId, recipe) => {
      created += 1;
      const id = `00000000-0000-4000-8000-${String(created).padStart(12, '0')}`;
      const row = { accountId, recipe: stored(id, recipe) };
      rows.set(id, row);
      return Promise.resolve(row.recipe);
    },
    replace: (accountId, id, recipe) => {
      if (own(accountId, id) === undefined) return Promise.resolve(undefined);
      const row = { accountId, recipe: stored(id, recipe) };
      rows.set(id, row);
      return Promise.resolve(row.recipe);
    },
    find: (accountId, id) => Promise.resolve(own(accountId, id)),
    list: (accountId) =>
      Promise.resolve(
        [...rows.values()]
          .filter((row) => row.accountId === accountId)
          .map(({ recipe }) => ({
            id: recipe.id,
            title: recipe.title,
            totalMinutes: recipe.totalMinutes,
            difficulty: recipe.difficulty,
            hasSteps: recipe.steps.length > 0,
          })),
      ),
    delete: (accountId, id) => Promise.resolve(own(accountId, id) !== undefined && rows.delete(id)),
  };
  return { repository, rows };
}
