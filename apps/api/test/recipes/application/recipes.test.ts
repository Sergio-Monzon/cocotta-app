import type { Allergen } from '@cocotta/domain';
import { describe, expect, it } from 'vitest';

import { CreateRecipe } from '../../../src/recipes/application/use-cases/create-recipe.js';
import { DeleteRecipe } from '../../../src/recipes/application/use-cases/delete-recipe.js';
import { EmptyPhotoBin } from '../../../src/recipes/application/use-cases/empty-photo-bin.js';
import { GetMyRecipe } from '../../../src/recipes/application/use-cases/get-my-recipe.js';
import { ListMyRecipes } from '../../../src/recipes/application/use-cases/list-my-recipes.js';
import type { RecipeInput } from '../../../src/recipes/application/use-cases/recipe-input.js';
import { RecipeViews } from '../../../src/recipes/application/use-cases/recipe-view.js';
import { ReplaceRecipe } from '../../../src/recipes/application/use-cases/replace-recipe.js';
import type { SignedInAccount } from '../../../src/shared/auth/signed-in-account.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import { RetryLaterError } from '../../../src/shared/errors/retry-later-error.js';
import { fakeDiscardedPhotos, fakeObjectStorage } from '../../support/photo-fakes.js';
import { fakeRecipeRepository } from '../../support/recipe-fakes.js';

const signedIn = (id: string): SignedInAccount => ({
  id,
  emailVerified: true,
  signedInAt: new Date('2026-12-18T08:00:00Z'),
});
const ANA = signedIn('ana');
const BEA = signedIn('bea');
const line = (name: string, addedAllergens: readonly Allergen[] = []) => ({
  name,
  quantity: null,
  unit: null,
  note: '',
  addedAllergens,
});

function croquetas(changes: Partial<RecipeInput> = {}): RecipeInput {
  return {
    title: ' Croquetas  de jamón ',
    ingredients: [
      { ...line('Leche'), quantity: 1, unit: 'l' },
      line('HARINA de trigo'),
      line('Pan de mi pueblo'),
    ],
    steps: [],
    servings: null,
    activeMinutes: null,
    totalMinutes: null,
    difficulty: null,
    photoAlt: '',
    ...changes,
  };
}

function recipes() {
  const { repository, rows } = fakeRecipeRepository();
  const { storage } = fakeObjectStorage();
  const views = new RecipeViews(storage);
  const bin = new EmptyPhotoBin(fakeDiscardedPhotos().discarded, storage, () => undefined);
  return {
    rows,
    create: new CreateRecipe(repository, views),
    replace: new ReplaceRecipe(repository, views),
    get: new GetMyRecipe(repository, views),
    list: new ListMyRecipes(repository, views),
    remove: new DeleteRecipe(repository, bin),
  };
}

const NOT_FOUND = new CodedError(CODES.RECIPE_NOT_FOUND);
const INVALID = new CodedError(CODES.RECIPE_INVALID);

describe('a private recipe (UXP-1)', () => {
  it('is stored tidy, and read back by its author', async () => {
    const { create, get } = recipes();

    const recipe = await create.execute(ANA, croquetas());

    expect(recipe.title).toBe('Croquetas de jamón');
    expect(await get.execute(ANA, recipe.id)).toEqual(recipe);
  });

  it('is not saved without a title or an ingredient', async () => {
    const { create, rows } = recipes();

    await expect(create.execute(ANA, croquetas({ title: '' }))).rejects.toThrow(INVALID);
    await expect(create.execute(ANA, croquetas({ ingredients: [] }))).rejects.toThrow(INVALID);
    expect(rows.size).toBe(0);
  });

  it('is replaced whole, and keeps its id', async () => {
    const { create, replace, get } = recipes();
    const { id } = await create.execute(ANA, croquetas({ servings: 6 }));

    await replace.execute(ANA, id, croquetas({ title: 'Croquetas', ingredients: [line('Sal')] }));

    expect(await get.execute(ANA, id)).toMatchObject({
      id,
      title: 'Croquetas',
      servings: null,
      ingredients: [{ name: 'Sal' }],
    });
  });

  it('stays as it was when the new version breaks a rule', async () => {
    const { create, replace, get } = recipes();
    const recipe = await create.execute(ANA, croquetas());

    await expect(replace.execute(ANA, recipe.id, croquetas({ title: 'a' }))).rejects.toThrow(
      INVALID,
    );
    expect(await get.execute(ANA, recipe.id)).toEqual(recipe);
  });

  it('does not exist for anyone else, not even to change or delete it', async () => {
    const { create, replace, get, remove, list } = recipes();
    const recipe = await create.execute(ANA, croquetas());

    await expect(get.execute(BEA, recipe.id)).rejects.toThrow(NOT_FOUND);
    await expect(replace.execute(BEA, recipe.id, croquetas())).rejects.toThrow(NOT_FOUND);
    await expect(remove.execute(BEA, recipe.id)).rejects.toThrow(NOT_FOUND);
    expect(await list.execute(BEA)).toEqual({ recipes: [], next: null, total: 0 });
    expect(await get.execute(ANA, recipe.id)).toEqual(recipe);
  });

  it('is gone once deleted', async () => {
    const { create, get, remove } = recipes();
    const { id } = await create.execute(ANA, croquetas());

    await remove.execute(ANA, id);

    await expect(get.execute(ANA, id)).rejects.toThrow(NOT_FOUND);
    await expect(remove.execute(ANA, id)).rejects.toThrow(NOT_FOUND);
  });

  it('is in the list of its author, which says whether it has steps', async () => {
    const { create, list } = recipes();
    await create.execute(ANA, croquetas({ totalMinutes: 270, difficulty: 'hard' }));

    expect((await list.execute(ANA)).recipes).toEqual([
      {
        id: expect.any(String) as string,
        title: 'Croquetas de jamón',
        totalMinutes: 270,
        difficulty: 'hard',
        hasSteps: false,
        photo: null,
        published: false,
      },
    ]);
  });
});

describe('the allergens of a recipe (D-ALLERGENLOCK)', () => {
  it('are those of its listed ingredients, written in any way, and those that the author adds', async () => {
    const recipe = await recipes().create.execute(
      ANA,
      croquetas({
        ingredients: [line('Leche'), line('HARINA de trigo'), line('Preparado', ['celery'])],
      }),
    );

    expect(recipe.allergens).toEqual({
      status: 'declared',
      allergens: ['gluten', 'milk', 'celery'],
    });
    expect(recipe.ingredients.map(({ linked }) => linked)).toEqual([true, true, false]);
    expect(recipe.ingredients.map(({ addedAllergens }) => addedAllergens)).toEqual([
      [],
      [],
      ['celery'],
    ]);
  });

  it('are not declared, rather than none, when nothing brings any', async () => {
    const recipe = await recipes().create.execute(ANA, croquetas({ ingredients: [line('Sal')] }));

    expect(recipe.allergens).toEqual({ status: 'not_declared' });
  });

  it('never count what only some brands have (D-INGLABEL)', async () => {
    const recipe = await recipes().create.execute(
      ANA,
      croquetas({ ingredients: [line('Jamón cocido')] }),
    );

    expect(recipe.allergens).toEqual({ status: 'not_declared' });
    expect(recipe.ingredients[0]?.mayContain).toEqual(['soybeans', 'milk']);
  });

  it('are kept once each, in the order of Annex II', async () => {
    const recipe = await recipes().create.execute(
      ANA,
      croquetas({
        ingredients: [line('Pan de mi pueblo', ['celery', 'eggs', 'celery']), line('Salsa')],
      }),
    );

    expect(recipe.ingredients[0]?.addedAllergens).toEqual(['eggs', 'celery']);
    expect(recipe.allergens).toEqual({ status: 'declared', allergens: ['eggs', 'celery'] });
  });
});

// Until v0.4.1, the author added them to the whole recipe (ADR-0018 § 3).
describe('the allergens that a recipe of before has as a whole (D-INGALLERGENS)', () => {
  /** As v0.4.1 left it: no request can write them any more. */
  async function readOld(ingredients: RecipeInput['ingredients']) {
    const { rows, create, get } = recipes();
    const { id } = await create.execute(ANA, croquetas({ ingredients }));
    const row = rows.get(id);
    if (row === undefined) throw new Error('No recipe.');
    rows.set(id, { ...row, recipe: { ...row.recipe, addedAllergens: ['nuts', 'celery'] } });
    return get.execute(ANA, id);
  }
  const added = ({ ingredients }: Awaited<ReturnType<typeof readOld>>) =>
    ingredients.map(({ addedAllergens }) => addedAllergens);

  it('are of its unknown ingredient, with the ones that it already had', async () => {
    const recipe = await readOld([line('Leche'), line('Pan de mi pueblo', ['gluten', 'nuts'])]);

    expect(added(recipe)).toEqual([[], ['gluten', 'nuts', 'celery']]);
    expect(recipe.allergens).toEqual({
      status: 'declared',
      allergens: ['gluten', 'milk', 'nuts', 'celery'],
    });
    expect(recipe).not.toHaveProperty('addedAllergens');
  });

  // Nobody knows whose they are, and one that is missing does more harm than one too many.
  it('are of each one with several', async () => {
    const recipe = await readOld([line('Pan de mi pueblo'), line('Leche'), line('Salsa')]);

    expect(added(recipe)).toEqual([['nuts', 'celery'], [], ['nuts', 'celery']]);
  });

  it('go away with the unknown ingredients: the list says the ones of the others', async () => {
    const recipe = await readOld([line('Leche')]);

    expect(added(recipe)).toEqual([[]]);
    expect(recipe.allergens).toEqual({ status: 'declared', allergens: ['milk'] });
  });
});

describe('how many recipes an account creates in a day', () => {
  it('takes 50, refuses one more without saving it, and gives a place back for one deleted', async () => {
    const { create, list, remove } = recipes();
    const ids: string[] = [];
    for (let n = 0; n < 50; n += 1) ids.push((await create.execute(ANA, croquetas())).id);

    const refused = create.execute(ANA, croquetas());
    await expect(refused).rejects.toBeInstanceOf(RetryLaterError);
    await expect(refused).rejects.toMatchObject({
      code: CODES.RECIPES_DAILY_FULL,
      seconds: 86_400,
    });
    expect((await list.execute(ANA)).recipes).toHaveLength(50);
    await expect(create.execute(BEA, croquetas())).resolves.toBeDefined();

    await remove.execute(ANA, ids[0] ?? '');
    await expect(create.execute(ANA, croquetas())).resolves.toBeDefined();
  });
});
