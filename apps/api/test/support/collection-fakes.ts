import type {
  CollectedRecipe,
  CollectionReplacement,
  CollectionRepository,
} from '../../src/collections/application/ports/collection-repository.js';
import type {
  PublicCollection,
  PublicCollections,
  PublicCollectionSummary,
} from '../../src/collections/application/ports/public-collections.js';

/** The public collections, in memory, each one with some public recipe, and the cursors asked for. */
export const fakePublicCollections = (
  collections: readonly (PublicCollection & Pick<PublicCollectionSummary, 'photoKey'>)[] = [],
  next: string | null = null,
): PublicCollections & { readonly asked: (string | undefined)[] } => ({
  asked: [],
  newest(after) {
    this.asked.push(after);
    return Promise.resolve({
      collections: collections.map(({ id, alias, name, recipeCount, photoKey }) => ({
        id,
        alias,
        name,
        recipeCount,
        photoKey,
      })),
      next,
    });
  },
  find: (id) => Promise.resolve(collections.find((collection) => collection.id === id)),
  list: (alias) =>
    Promise.resolve(
      collections
        .filter((collection) => collection.alias === alias)
        .map(({ id, name, recipeCount, photoKey }) => ({ id, name, recipeCount, photoKey })),
    ),
});

/** The collections of each account in memory. Every recipe of `cards` can be seen by everyone. */
export function fakeCollectionRepository(
  cards: Readonly<Record<string, NonNullable<CollectedRecipe['recipe']>>> = {},
) {
  const rows = new Map<string, CollectionReplacement & { accountId: string; recipes: string[] }>();
  const own = (accountId: string, id: string) => {
    const row = rows.get(id);
    return row?.accountId === accountId ? row : undefined;
  };
  const newestOf = (accountId: string) =>
    [...rows.entries()].filter(([, row]) => row.accountId === accountId).reverse();
  const create = (accountId: string, collection: CollectionReplacement, recipes: string[] = []) => {
    const id = `00000000-0000-4000-8000-${String(rows.size + 1).padStart(12, '0')}`;
    rows.set(id, { ...collection, accountId, recipes });
    return id;
  };

  const repository: CollectionRepository = {
    list: (accountId) =>
      Promise.resolve(
        newestOf(accountId).map(([id, row]) => ({
          id,
          name: row.name,
          public: row.public,
          recipeCount: row.recipes.length,
        })),
      ),
    listFor: (accountId, recipeId) =>
      Promise.resolve(
        newestOf(accountId).map(([id, row]) => ({
          id,
          name: row.name,
          public: row.public,
          recipeCount: row.recipes.length,
          hasRecipe: row.recipes.includes(recipeId),
        })),
      ),
    find: (accountId, id) => {
      const row = own(accountId, id);
      return Promise.resolve(
        row && {
          id,
          name: row.name,
          description: row.description,
          public: row.public,
          recipeCount: row.recipes.length,
          recipes: row.recipes.map((recipe) => ({ id: recipe, recipe: cards[recipe] ?? null })),
          next: null,
        },
      );
    },
    // The order is the adapter's, which the integration tests check.
    covers: (accountId, id) => {
      const row = own(accountId, id);
      return Promise.resolve(
        row && {
          covers: row.recipes.flatMap((recipe) => {
            const card = cards[recipe];
            if (!card?.published || card.photoKey === null) return [];
            return [{ id: recipe, title: card.title, alias: card.alias, photoKey: card.photoKey }];
          }),
          next: null,
        },
      );
    },
    // As if each was created just now: it counts a whole day.
    createdInLastDay: (accountId) => Promise.resolve(newestOf(accountId).map(() => 86_400)),
    create: (accountId, collection) => Promise.resolve(create(accountId, collection)),
    replace: (accountId, id, { cover, ...collection }) => {
      const row = own(accountId, id);
      if (row !== undefined) {
        rows.set(id, { ...row, ...collection, ...(cover === undefined ? {} : { cover }) });
      }
      return Promise.resolve(row !== undefined);
    },
    delete: (accountId, id) => Promise.resolve(own(accountId, id) !== undefined && rows.delete(id)),
    save: (accountId, recipeId, changes) => {
      const named = [...changes.add, ...changes.remove];
      if (named.some((id) => own(accountId, id) === undefined)) {
        return Promise.resolve('no_collection');
      }
      const adds = changes.add.length > 0 || changes.create !== undefined;
      if (adds && !(recipeId in cards)) return Promise.resolve('no_recipe');
      for (const id of named) {
        const row = own(accountId, id);
        if (row === undefined) continue;
        row.recipes = row.recipes.filter((other) => other !== recipeId);
        if (changes.add.includes(id)) row.recipes.unshift(recipeId);
      }
      if (changes.create !== undefined) create(accountId, changes.create, [recipeId]);
      return Promise.resolve('saved');
    },
  };
  return { repository, rows };
}
