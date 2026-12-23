import { recipeResponseSchema } from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Kysely } from 'kysely';
import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';

import { KyselyRecipeRepository } from '../../../src/recipes/adapters/persistence/kysely-recipe-repository.js';
import type { Database } from '../../../src/shared/database/database.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../support/fakes.js';
import { testingAppModule } from '../../support/testing-app.js';
import { insertAccount } from '../support/accounts.js';
import { createMigratedDatabase, startPostgres } from '../support/postgres.js';

// The recipes of the session on a real Postgres, from the request to the row. Only who sends each
// request is a stand-in: `me.test.ts` already proves the guard against the Auth emulator.

const ANA = 'ana-uid';
const BEA = 'bea-uid';

const BODY = {
  title: 'Croquetas de jamón',
  ingredients: [
    { name: 'leche', quantity: 1, unit: 'l', note: '', addedAllergens: [] },
    { name: 'HARINA de trigo', quantity: 0.29, unit: 'kg', note: 'tamizada', addedAllergens: [] },
    {
      name: 'Pan de mi pueblo',
      quantity: null,
      unit: null,
      note: '',
      addedAllergens: ['celery'],
    },
    { name: 'sal', quantity: null, unit: 'to_taste', note: '', addedAllergens: [] },
  ],
  steps: ['Derrite.\n\nRemueve.', 'Fríe, «sin prisa»; con \\ y {llaves}.'],
  servings: 6,
  activeMinutes: 75,
  totalMinutes: 270,
  difficulty: 'hard',
  photoAlt: '',
};

describe('/recipes, on a real Postgres', () => {
  let container: StartedPostgreSqlContainer | undefined;
  let database: Kysely<Database> | undefined;
  let app: NestFastifyApplication | undefined;

  function started() {
    if (database === undefined || app === undefined) {
      throw new Error('beforeAll did not finish.');
    }
    return { db: database, app };
  }

  beforeAll(async () => {
    container = await startPostgres();
    database = await createMigratedDatabase(container, 'recipes');
    await insertAccount(database, { id: ANA, alias: 'ana' });
    await insertAccount(database, { id: BEA, alias: 'bea' });
    const moduleRef = await testingAppModule({
      identity: fakeIdentity({ ana: identityOf(ANA, true), bea: identityOf(BEA, true) }),
      accounts: fakeAccounts([ANA, BEA]),
      recipes: new KyselyRecipeRepository(database),
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterAll(async () => {
    await app?.close();
    await database?.destroy();
    await container?.stop();
  });

  afterEach(async () => {
    await database?.deleteFrom('recipes').execute();
  });

  function call(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    payload?: object,
    token = 'ana',
  ) {
    return started().app.inject({
      method,
      url,
      headers: { authorization: `Bearer ${token}` },
      ...(payload === undefined ? {} : { payload }),
    });
  }
  async function newRecipe(body: object = BODY, token = 'ana') {
    const response = await call('POST', '/recipes', body, token);
    expect(response.statusCode).toBe(201);
    return recipeResponseSchema.parse(response.json());
  }
  const read = async (id: string) =>
    recipeResponseSchema.parse((await call('GET', `/recipes/${id}`)).json());

  it('keeps every field, in its order, and links what the list knows', async () => {
    const recipe = await newRecipe();

    expect(recipe).toEqual({
      ...BODY,
      id: recipe.id,
      ingredients: [
        { ...BODY.ingredients[0], linked: true, contains: ['milk'], mayContain: [] },
        { ...BODY.ingredients[1], linked: true, contains: ['gluten'], mayContain: [] },
        { ...BODY.ingredients[2], linked: false, contains: [], mayContain: [] },
        { ...BODY.ingredients[3], linked: true, contains: [], mayContain: [] },
      ],
      allergens: { status: 'declared', allergens: ['gluten', 'milk', 'celery'] },
      photo: null,
    });
    expect(await read(recipe.id)).toEqual(recipe);
  });

  it('keeps a recipe with only a title and an ingredient', async () => {
    const halfway = {
      ...BODY,
      ingredients: [BODY.ingredients[3]],
      steps: [],
      servings: null,
      activeMinutes: null,
      totalMinutes: null,
      difficulty: null,
    };

    expect(await newRecipe(halfway)).toMatchObject({
      ...halfway,
      allergens: { status: 'not_declared' },
    });
  });

  it('changes the allergens of every recipe when the list is corrected (ADR-0015)', async () => {
    const { id } = await newRecipe({
      ...BODY,
      ingredients: [{ ...BODY.ingredients[3], addedAllergens: ['celery'] }],
    });
    const { db } = started();

    await db
      .updateTable('ingredients')
      .set({ contains: ['fish'] })
      .where('id', '=', 'sal')
      .execute();
    try {
      expect((await read(id)).allergens).toEqual({
        status: 'declared',
        allergens: ['fish', 'celery'],
      });
    } finally {
      await db.updateTable('ingredients').set({ contains: [] }).where('id', '=', 'sal').execute();
    }
  });

  // D-ALLERGENLOCK: a recipe cannot hide an allergen because it was written before the list grew.
  it('links the recipes already saved when a name enters the list, and no other line', async () => {
    const { db } = started();
    const { id } = await newRecipe({
      ...BODY,
      ingredients: [
        { ...BODY.ingredients[2], name: 'Pan  Candeal,', addedAllergens: ['nuts'] },
        { ...BODY.ingredients[2], name: 'pan de hogaza', addedAllergens: [] },
        BODY.ingredients[0],
      ],
    });
    expect((await read(id)).ingredients[0]).toMatchObject({ linked: false, contains: [] });
    // Of the whole recipe, as v0.4.1 left it. The bread is still in it, so they stay with it too.
    await db
      .updateTable('recipes')
      .set({ added_allergens: ['fish'] })
      .where('id', '=', id)
      .execute();

    await db
      .insertInto('ingredients')
      .values({ id: 'pan-candeal', name: 'Pan candeal', contains: ['gluten'], may_contain: [] })
      .execute();
    await db
      .insertInto('ingredient_names')
      .values({ key: 'pan candeal', ingredient_id: 'pan-candeal', name: 'Pan candeal' })
      .execute();

    try {
      const now = await read(id);
      expect(now.ingredients).toMatchObject([
        // What its author said stays, beside what the list says now (ADR-0018 § 3).
        {
          name: 'Pan Candeal,',
          linked: true,
          contains: ['gluten'],
          addedAllergens: ['fish', 'nuts'],
        },
        { name: 'pan de hogaza', linked: false, addedAllergens: ['fish'] },
        { name: 'leche', linked: true, contains: ['milk'], addedAllergens: [] },
      ]);
      expect(now.allergens).toEqual({
        status: 'declared',
        allergens: ['gluten', 'fish', 'milk', 'nuts'],
      });
    } finally {
      await db.deleteFrom('recipes').execute();
      await db.deleteFrom('ingredient_names').where('key', '=', 'pan candeal').execute();
      await db.deleteFrom('ingredients').where('id', '=', 'pan-candeal').execute();
    }
  });

  // A correction of the list can be that a name meant another thing.
  it.each([
    [
      'is moved',
      async (db: Kysely<Database>) => {
        await db
          .updateTable('ingredient_names')
          .set({ ingredient_id: 'bacalao' })
          .where('key', '=', 'prueba de nombre')
          .execute();
      },
    ],
    [
      'goes and comes back',
      async (db: Kysely<Database>) => {
        await db.deleteFrom('ingredient_names').where('key', '=', 'prueba de nombre').execute();
        await db
          .insertInto('ingredient_names')
          .values({ key: 'prueba de nombre', ingredient_id: 'bacalao', name: 'prueba de nombre' })
          .execute();
      },
    ],
  ])('corrects the saved recipes when a name of the list %s (D-ALLERGENLOCK)', async (_, move) => {
    const { db } = started();
    await db
      .insertInto('ingredient_names')
      .values({ key: 'prueba de nombre', ingredient_id: 'pan', name: 'prueba de nombre' })
      .execute();
    try {
      const { id, allergens } = await newRecipe({
        ...BODY,
        ingredients: [{ ...BODY.ingredients[0], name: 'Prueba de nombre' }],
      });
      expect(allergens).toEqual({ status: 'declared', allergens: ['gluten'] });

      await move(db);

      const now = await read(id);
      expect(now.allergens).toEqual({ status: 'declared', allergens: ['fish'] });
    } finally {
      await db.deleteFrom('recipes').execute();
      await db.deleteFrom('ingredient_names').where('key', '=', 'prueba de nombre').execute();
    }
  });

  // D-RATELIMIT: what the account created in the last 24 hours and still has.
  it('counts the recipes created in the last day, and not the older ones nor those of others', async () => {
    const { db } = started();
    const repository = new KyselyRecipeRepository(db);
    try {
      const { id } = await newRecipe();
      await newRecipe();
      await db
        .updateTable('recipes')
        .set({ created_at: sql<Date>`now() - interval '25 hours'` })
        .where('id', '=', id)
        .execute();

      const [left, ...others] = await repository.createdInLastDay(ANA);
      expect(others).toEqual([]);
      expect(left).toBeGreaterThan(86_300);
      expect(left).toBeLessThanOrEqual(86_400);
      expect(await repository.createdInLastDay(BEA)).toEqual([]);
    } finally {
      await db.deleteFrom('recipes').execute();
    }
  });

  it('links a name with characters that nobody sees (D-ALLERGENLOCK)', async () => {
    const { ingredients, allergens } = await newRecipe({
      ...BODY,
      ingredients: [{ ...BODY.ingredients[0], name: 'le\u00adche' }],
    });
    expect(ingredients[0]).toMatchObject({ name: 'leche', linked: true });
    expect(allergens).toEqual({ status: 'declared', allergens: ['milk'] });
  });

  it('cannot lose an ingredient of the list that a recipe uses', async () => {
    await newRecipe({ ...BODY, ingredients: [{ ...BODY.ingredients[0], name: 'jamón cocido' }] });
    const { db } = started();

    await expect(
      db.transaction().execute(async (trx) => {
        await trx
          .deleteFrom('ingredient_names')
          .where('ingredient_id', '=', 'jamon-cocido')
          .execute();
        await trx.deleteFrom('ingredients').where('id', '=', 'jamon-cocido').execute();
      }),
    ).rejects.toThrow(/recipe_ingredients_ingredient/);
  });

  it('replaces the whole recipe, and links it again', async () => {
    const { id } = await newRecipe();

    const response = await call('PUT', `/recipes/${id}`, {
      ...BODY,
      title: 'Croquetas',
      // Without what the author said before of the bread.
      ingredients: [{ ...BODY.ingredients[2], addedAllergens: [] }, BODY.ingredients[0]],
      steps: [],
    });

    expect(response.statusCode).toBe(200);
    expect(await read(id)).toEqual(response.json());
    expect(await read(id)).toMatchObject({
      title: 'Croquetas',
      ingredients: [{ name: 'Pan de mi pueblo', addedAllergens: [] }, { name: 'leche' }],
      steps: [],
      allergens: { status: 'declared', allergens: ['milk'] },
    });
  });

  // ADR-0018 § 3. They stay where v0.4.1 wrote them until their author saves the recipe.
  it('gives the allergens of a whole recipe to its unknown ingredient, and saves them there', async () => {
    const { db } = started();
    const { id } = await newRecipe();
    await db
      .updateTable('recipes')
      .set({ added_allergens: ['nuts'] })
      .where('id', '=', id)
      .execute();

    const { ingredients, allergens } = await read(id);
    expect(ingredients[2]?.addedAllergens).toEqual(['nuts', 'celery']);
    expect(allergens).toMatchObject({ allergens: ['gluten', 'milk', 'nuts', 'celery'] });

    await call('PUT', `/recipes/${id}`, BODY);
    expect((await read(id)).ingredients[2]?.addedAllergens).toEqual(['celery']);
    expect(
      await db.selectFrom('recipes').select('added_allergens').where('id', '=', id).execute(),
    ).toEqual([{ added_allergens: [] }]);
  });

  it('never mixes two versions that the same account saves at once', async () => {
    const { id } = await newRecipe();
    const version = (name: string) => ({
      ...BODY,
      title: `Versión ${name}`,
      ingredients: Array.from({ length: 20 }, () => ({ ...BODY.ingredients[0], name })),
    });

    const answers = await Promise.all(
      ['uno', 'dos', 'tres', 'cuatro'].map((name) => call('PUT', `/recipes/${id}`, version(name))),
    );

    expect(answers.map(({ statusCode }) => statusCode)).toEqual([200, 200, 200, 200]);
    const { title, ingredients } = await read(id);
    expect(ingredients).toHaveLength(20);
    expect(new Set(ingredients.map(({ name }) => `Versión ${name}`))).toEqual(new Set([title]));
  });

  it('lists the recipes of the account, the last one saved first', async () => {
    const first = await newRecipe({ ...BODY, title: 'Primera' });
    const second = await newRecipe({ ...BODY, title: 'Segunda', steps: [] });
    await newRecipe({ ...BODY, title: 'De Bea' }, 'bea');
    const titles = async () =>
      (await call('GET', '/recipes'))
        .json<{ recipes: { title: string; hasSteps: boolean }[] }>()
        .recipes.map(({ title, hasSteps }) => [title, hasSteps]);

    expect(await titles()).toEqual([
      ['Segunda', false],
      ['Primera', true],
    ]);
    await call('PUT', `/recipes/${first.id}`, { ...BODY, title: 'Primera' });
    expect(await titles()).toEqual([
      ['Primera', true],
      ['Segunda', false],
    ]);
    expect(second.id).not.toBe(first.id);
  });

  describe('another account', () => {
    it('can neither read, change nor delete a recipe, and learns nothing about it', async () => {
      const recipe = await newRecipe();

      for (const [method, payload] of [['GET'], ['PUT', BODY], ['DELETE']] as const) {
        const response = await call(method, `/recipes/${recipe.id}`, payload, 'bea');
        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({ statusCode: 404, code: 'RECIPE_NOT_FOUND' });
      }
      expect((await call('GET', '/recipes', undefined, 'bea')).json()).toEqual({ recipes: [] });
      expect(await read(recipe.id)).toEqual(recipe);
    });
  });

  it('answers 404 to an id that is not one, instead of failing', async () => {
    for (const id of ['1', 'not-an-id', "'; drop table recipes; --"]) {
      expect((await call('GET', `/recipes/${encodeURIComponent(id)}`)).statusCode).toBe(404);
    }
  });

  it('deletes the recipe with its ingredients', async () => {
    const { id } = await newRecipe();

    expect((await call('DELETE', `/recipes/${id}`)).statusCode).toBe(204);

    expect((await call('GET', `/recipes/${id}`)).statusCode).toBe(404);
    const { rows } = await sql<{ left: number }>`
      select count(*)::int as left from recipe_ingredients
    `.execute(started().db);
    expect(rows).toEqual([{ left: 0 }]);
  });

  it('goes with its account (D-DELETE): the recipes of M3 are all private', async () => {
    const { db } = started();
    await insertAccount(db, { id: 'eva-uid', alias: 'eva' });
    await db.insertInto('recipes').values({ account_id: 'eva-uid', title: 'De Eva' }).execute();

    await db.deleteFrom('accounts').where('id', '=', 'eva-uid').execute();

    expect(await db.selectFrom('recipes').select('title').execute()).toEqual([]);
  });

  describe('the tables', () => {
    it.each([
      ['recipes_title_not_blank', { title: ' ' }],
      ['recipes_servings_range', { servings: 51 }],
      ['recipes_active_minutes_range', { active_minutes: 0 }],
      ['recipes_total_minutes_range', { total_minutes: 10_081 }],
      ['recipes_total_not_less_than_active', { active_minutes: 30, total_minutes: 29 }],
      ['recipes_difficulty_known', { difficulty: 'impossible' as never }],
      ['recipes_added_allergens_known', { added_allergens: ['lactose' as never] }],
    ])('refuse by %s what no rule allows', async (constraint, values) => {
      await expect(
        started()
          .db.insertInto('recipes')
          .values({ account_id: ANA, title: 'Prueba', ...values })
          .execute(),
      ).rejects.toThrow(new RegExp(constraint, 'u'));
    });

    it.each([
      ['recipe_ingredients_name_not_blank', { name: '' }],
      ['recipe_ingredients_quantity_positive', { quantity: 0, unit: 'g' as const }],
      ['recipe_ingredients_unit_known', { quantity: 1, unit: 'handful' as never }],
      ['recipe_ingredients_unit_with_quantity', { unit: 'g' as const }],
      ['recipe_ingredients_unit_with_quantity', { quantity: 1, unit: 'to_taste' as const }],
      ['recipe_ingredients_added_allergens_known', { added_allergens: ['lactose' as never] }],
    ])('refuse by %s a line that no rule allows', async (constraint, values) => {
      const { id } = await newRecipe();
      await expect(
        started()
          .db.insertInto('recipe_ingredients')
          .values({ recipe_id: id, position: 40, name: 'Prueba', name_key: 'prueba', ...values })
          .execute(),
      ).rejects.toThrow(new RegExp(constraint, 'u'));
    });
  });
});
