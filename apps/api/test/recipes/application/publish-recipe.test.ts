import { beforeEach, describe, expect, it } from 'vitest';

import { CreateRecipe } from '../../../src/recipes/application/use-cases/create-recipe.js';
import { GetMyRecipe } from '../../../src/recipes/application/use-cases/get-my-recipe.js';
import { PublishRecipe } from '../../../src/recipes/application/use-cases/publish-recipe.js';
import type { RecipeInput } from '../../../src/recipes/application/use-cases/recipe-input.js';
import { RecipeViews } from '../../../src/recipes/application/use-cases/recipe-view.js';
import { ReplaceRecipe } from '../../../src/recipes/application/use-cases/replace-recipe.js';
import { UnpublishRecipe } from '../../../src/recipes/application/use-cases/unpublish-recipe.js';
import type { SignedInAccount } from '../../../src/shared/auth/signed-in-account.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import { fakeObjectStorage } from '../../support/photo-fakes.js';
import { fakeRecipeRepository } from '../../support/recipe-fakes.js';

const signedIn = (id: string): SignedInAccount => ({
  id,
  emailVerified: true,
  signedInAt: new Date('2026-12-23T08:00:00Z'),
});
const ANA = signedIn('ana');
const BEA = signedIn('bea');
const LINE = { quantity: null, unit: null, note: '', addedAllergens: [] };

const COMPLETE: RecipeInput = {
  title: 'Croquetas',
  ingredients: [
    { ...LINE, name: 'Leche' },
    { ...LINE, name: 'Pan de mi pueblo' },
  ],
  steps: ['Mezclar'],
  servings: null,
  activeMinutes: null,
  totalMinutes: null,
  difficulty: 'easy',
  photoAlt: '',
};
const REVIEW = {
  allergensReviewed: true,
  ingredients: COMPLETE.ingredients.map(({ name, note, addedAllergens }) => ({
    name,
    note,
    savedAllergens: addedAllergens,
    addedAllergens,
  })),
};

const NOT_FOUND = new CodedError(CODES.RECIPE_NOT_FOUND);
const NOT_REVIEWED = new CodedError(CODES.ALLERGENS_NOT_REVIEWED);
const NOT_PUBLISHABLE = new CodedError(CODES.RECIPE_NOT_PUBLISHABLE);
const CHANGED = new CodedError(CODES.RECIPE_CHANGED);

function setUp() {
  const { repository } = fakeRecipeRepository();
  const views = new RecipeViews(fakeObjectStorage().storage);
  return {
    create: new CreateRecipe(repository, views),
    replace: new ReplaceRecipe(repository, views),
    get: new GetMyRecipe(repository, views),
    publish: new PublishRecipe(repository, views),
    unpublish: new UnpublishRecipe(repository),
  };
}

let recipes: ReturnType<typeof setUp>;
let id: string;

beforeEach(async () => {
  recipes = setUp();
  ({ id } = await recipes.create.execute(ANA, COMPLETE));
});

describe('publishing a recipe (UXP-2, ADR-0018)', () => {
  it('makes it public, and it was private until then', async () => {
    expect((await recipes.get.execute(ANA, id)).published).toBe(false);

    expect((await recipes.publish.execute(ANA, id, REVIEW)).published).toBe(true);

    expect((await recipes.get.execute(ANA, id)).published).toBe(true);
  });

  it('saves the allergens given to an unknown ingredient at that moment', async () => {
    await recipes.publish.execute(ANA, id, {
      allergensReviewed: true,
      ingredients: [
        { name: 'Leche', note: '', savedAllergens: [], addedAllergens: [] },
        {
          name: 'Pan de mi pueblo',
          note: '',
          savedAllergens: [],
          // As it arrives: twice, and in another order.
          addedAllergens: ['nuts', 'gluten', 'nuts'],
        },
      ],
    });

    const { ingredients, allergens } = await recipes.get.execute(ANA, id);
    expect(ingredients.map(({ addedAllergens }) => addedAllergens)).toEqual([
      [],
      ['gluten', 'nuts'],
    ]);
    expect(allergens).toEqual({ status: 'declared', allergens: ['gluten', 'milk', 'nuts'] });
  });

  it('needs the box, and stays private without it', async () => {
    await expect(
      recipes.publish.execute(ANA, id, { ...REVIEW, allergensReviewed: false }),
    ).rejects.toThrow(NOT_REVIEWED);
    expect((await recipes.get.execute(ANA, id)).published).toBe(false);
  });

  // p4: it says what is missing before it asks for anything else.
  it.each([{ steps: [] }, { difficulty: null }])(
    'refuses one with a gap, before it asks for the box: %o',
    async (gap) => {
      await recipes.replace.execute(ANA, id, { ...COMPLETE, ...gap });

      await expect(
        recipes.publish.execute(ANA, id, { ...REVIEW, allergensReviewed: false }),
      ).rejects.toThrow(NOT_PUBLISHABLE);
    },
  );

  it.each([
    ['another name', [{ ...REVIEW.ingredients[0], name: 'Nata' }, REVIEW.ingredients[1]]],
    ['another note', [{ ...REVIEW.ingredients[0], note: 'o nata' }, REVIEW.ingredients[1]]],
    ['one less', REVIEW.ingredients.slice(0, 1)],
    ['another order', [...REVIEW.ingredients].reverse()],
  ])('refuses a review of ingredients that are no longer those: %s', async (_, ingredients) => {
    await expect(
      recipes.publish.execute(ANA, id, { allergensReviewed: true, ingredients } as typeof REVIEW),
    ).rejects.toThrow(CHANGED);
    expect((await recipes.get.execute(ANA, id)).published).toBe(false);
  });

  // Another tab said that the bread has gluten: publishing the older list would lose it.
  it('refuses to write over an allergen that the author did not have in front', async () => {
    await recipes.replace.execute(ANA, id, {
      ...COMPLETE,
      ingredients: [
        { ...LINE, name: 'Leche' },
        { ...LINE, name: 'Pan de mi pueblo', addedAllergens: ['gluten'] },
      ],
    });

    await expect(recipes.publish.execute(ANA, id, REVIEW)).rejects.toThrow(CHANGED);
    const { ingredients } = await recipes.get.execute(ANA, id);
    expect(ingredients[1]?.addedAllergens).toEqual(['gluten']);
  });

  it('lets the author take one out, if they had it in front', async () => {
    await recipes.replace.execute(ANA, id, {
      ...COMPLETE,
      ingredients: [{ ...LINE, name: 'Leche', addedAllergens: ['nuts'] }],
    });

    const { ingredients } = await recipes.publish.execute(ANA, id, {
      allergensReviewed: true,
      ingredients: [{ name: 'Leche', note: '', savedAllergens: ['nuts'], addedAllergens: [] }],
    });

    expect(ingredients[0]?.addedAllergens).toEqual([]);
  });

  it('only lets its author', async () => {
    await expect(recipes.publish.execute(BEA, id, REVIEW)).rejects.toThrow(NOT_FOUND);
    await recipes.publish.execute(ANA, id, REVIEW);
    await expect(recipes.unpublish.execute(BEA, id)).rejects.toThrow(NOT_FOUND);
    expect((await recipes.get.execute(ANA, id)).published).toBe(true);
  });
});

describe('making it private again', () => {
  it('works, also when it already was, and asks for the box to publish it again', async () => {
    await recipes.publish.execute(ANA, id, REVIEW);

    await recipes.unpublish.execute(ANA, id);
    await recipes.unpublish.execute(ANA, id);

    expect((await recipes.get.execute(ANA, id)).published).toBe(false);
    await expect(
      recipes.publish.execute(ANA, id, { ...REVIEW, allergensReviewed: false }),
    ).rejects.toThrow(NOT_REVIEWED);
  });
});

describe('saving a public recipe', () => {
  beforeEach(async () => {
    await recipes.publish.execute(ANA, id, REVIEW);
  });

  it('keeps it public, and needs no box if its ingredients are the same', async () => {
    const saved = await recipes.replace.execute(ANA, id, {
      ...COMPLETE,
      title: 'Croquetas de la abuela',
      ingredients: COMPLETE.ingredients.map((line) => ({ ...line, quantity: 2, unit: 'cup' })),
    });

    expect(saved).toMatchObject({ title: 'Croquetas de la abuela', published: true });
  });

  it('needs the box if they change, and saves nothing without it', async () => {
    const changed = { ...COMPLETE, ingredients: [{ ...LINE, name: 'Harina de trigo' }] };

    await expect(recipes.replace.execute(ANA, id, changed)).rejects.toThrow(NOT_REVIEWED);
    expect((await recipes.get.execute(ANA, id)).ingredients).toHaveLength(2);

    const saved = await recipes.replace.execute(ANA, id, { ...changed, allergensReviewed: true });
    expect(saved).toMatchObject({ published: true, ingredients: [{ name: 'Harina de trigo' }] });
  });

  it.each([{ steps: [] }, { difficulty: null }])('cannot leave a gap: %o', async (gap) => {
    await expect(
      recipes.replace.execute(ANA, id, { ...COMPLETE, ...gap, allergensReviewed: true }),
    ).rejects.toThrow(NOT_PUBLISHABLE);
  });

  it('asks for nothing once it is private', async () => {
    await recipes.unpublish.execute(ANA, id);

    const saved = await recipes.replace.execute(ANA, id, {
      ...COMPLETE,
      steps: [],
      ingredients: [{ ...LINE, name: 'Sal' }],
    });

    expect(saved.published).toBe(false);
  });
});
