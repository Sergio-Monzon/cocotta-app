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
export function fakeRecipeRepository({
  onDiscard = () => undefined,
  onKeep = () => undefined,
}: { onDiscard?: (photoKey: string) => void; onKeep?: (photoKey: string) => void } = {}) {
  const rows = new Map<string, { accountId: string; recipe: StoredRecipe }>();
  let created = 0;

  function stored(id: string, recipe: RecipeToStore): StoredRecipe {
    return {
      ...recipe,
      id,
      addedAllergens: [],
      photoKey: rows.get(id)?.recipe.photoKey ?? null,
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
    // As if each was created just now: it counts a whole day.
    createdInLastDay: (accountId) =>
      Promise.resolve(
        [...rows.values()].filter((row) => row.accountId === accountId).map(() => 86_400),
      ),
    replace: (accountId, id, recipe) => {
      if (own(accountId, id) === undefined) return Promise.resolve(undefined);
      const row = { accountId, recipe: stored(id, recipe) };
      rows.set(id, row);
      return Promise.resolve(row.recipe);
    },
    setPhoto: (accountId, id, photoKey) => {
      const recipe = own(accountId, id);
      if (recipe === undefined) return Promise.resolve(undefined);
      if (recipe.photoKey !== null && recipe.photoKey !== photoKey) onDiscard(recipe.photoKey);
      if (photoKey !== null) onKeep(photoKey);
      const changed = { ...recipe, photoKey };
      rows.set(id, { accountId, recipe: changed });
      return Promise.resolve(changed);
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
            photoKey: recipe.photoKey,
          })),
      ),
    delete: (accountId, id) => {
      const recipe = own(accountId, id);
      if (recipe === undefined) return Promise.resolve(false);
      if (recipe.photoKey !== null) onDiscard(recipe.photoKey);
      return Promise.resolve(rows.delete(id));
    },
  };
  return { repository, rows };
}
