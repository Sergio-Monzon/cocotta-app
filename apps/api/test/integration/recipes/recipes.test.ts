import { randomUUID } from 'node:crypto';

import { recipeResponseSchema, type RecipeListResponse } from '@cocotta/contracts';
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
  /** Until Postgres says that a query waits for a transaction that is still open. */
  async function someoneWaits(): Promise<void> {
    await expect
      .poll(async () => {
        const { rows } = await sql<{ waiting: number }>`
          select count(*)::int as waiting from pg_locks where not granted
        `.execute(started().db);
        return rows[0]?.waiting;
      })
      .toBeGreaterThan(0);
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
      published: false,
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

  // T7e: the same pages as the public lists.
  it('goes through every page once, although a recipe is saved and another deleted meanwhile', async () => {
    const { db } = started();
    // Several at the same instant and others a microsecond apart, as in the public list.
    const saved = await db
      .insertInto('recipes')
      .values(
        Array.from({ length: 45 }, (_, index) => ({
          account_id: ANA,
          title: `Receta ${String(index)}`,
          steps: [],
          updated_at: sql<Date>`${`2026-12-23 10:00:00.${String(Math.floor(index / 3)).padStart(6, '0')}+00`}::timestamptz`,
        })),
      )
      .returning('id')
      .execute();
    await newRecipe(BODY, 'bea');
    const page = async (after?: string | null) =>
      (await call('GET', `/recipes${after ? `?after=${after}` : ''}`)).json<RecipeListResponse>();

    const first = await page();
    expect(first).toMatchObject({ total: 45 });
    expect(first.recipes).toHaveLength(20);
    await newRecipe();
    // The one where the next page starts can go.
    await call('DELETE', `/recipes/${first.recipes.at(-1)?.id ?? ''}`);
    const second = await page(first.next);
    const third = await page(second.next);

    expect(third).toMatchObject({ next: null, total: 45 });
    const seen = [first, second, third].flatMap(({ recipes }) => recipes.map(({ id }) => id));
    expect(seen).toHaveLength(45);
    expect(new Set(seen)).toEqual(new Set(saved.map(({ id }) => id)));
    expect((await call('GET', '/recipes?after=ayer')).json()).toEqual({
      statusCode: 400,
      code: 'REQUEST_QUERY_INVALID',
    });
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
      expect((await call('GET', '/recipes', undefined, 'bea')).json()).toEqual({
        recipes: [],
        next: null,
        total: 0,
      });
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

  describe('publishing (UXP-2, ADR-0018)', () => {
    const reviewOf = (ingredients: typeof BODY.ingredients) => ({
      allergensReviewed: true,
      ingredients: ingredients.map(({ name, note, addedAllergens }) => ({
        name,
        note,
        savedAllergens: addedAllergens,
        addedAllergens,
      })),
    });
    const REVIEW = reviewOf(BODY.ingredients);
    const publish = (id: string, body: object = REVIEW, token = 'ana') =>
      call('PUT', `/recipes/${id}/publication`, body, token);
    const publishedAt = (id: string) =>
      started()
        .db.selectFrom('recipes')
        .select('published_at')
        .where('id', '=', id)
        .executeTakeFirstOrThrow()
        .then((row) => row.published_at);

    it('publishes with the allergens of that moment, and hides it again', async () => {
      const { id } = await newRecipe();
      const [milk, flour, bread, salt] = REVIEW.ingredients;

      const response = await publish(id, {
        ...REVIEW,
        ingredients: [milk, flour, { ...bread, addedAllergens: ['nuts', 'celery'] }, salt],
      });

      expect(response.statusCode).toBe(200);
      const recipe = await read(id);
      expect(recipe.published).toBe(true);
      expect(recipe.ingredients.map(({ addedAllergens }) => addedAllergens)).toEqual([
        [],
        [],
        ['nuts', 'celery'],
        [],
      ]);
      expect((await call('DELETE', `/recipes/${id}/publication`)).statusCode).toBe(204);
      expect((await read(id)).published).toBe(false);
    });

    it('says in the list which ones are public', async () => {
      await newRecipe({ ...BODY, title: 'Privada' });
      const { id } = await newRecipe({ ...BODY, title: 'Pública' });
      await publish(id);

      const list = (await call('GET', '/recipes')).json<RecipeListResponse>();

      expect(new Map(list.recipes.map(({ title, published }) => [title, published]))).toEqual(
        new Map([
          ['Privada', false],
          ['Pública', true],
        ]),
      );
    });

    it('keeps the instant of the first time while it stays public, and takes a new one later', async () => {
      const { id } = await newRecipe();
      await publish(id);
      const first = await publishedAt(id);

      await publish(id);
      expect(await publishedAt(id)).toEqual(first);

      await call('DELETE', `/recipes/${id}/publication`);
      await publish(id);
      expect((await publishedAt(id))?.getTime()).toBeGreaterThan(first?.getTime() ?? Infinity);
    });

    // A recipe of v0.4.1 has its allergens in the whole recipe: what is reviewed takes their place.
    it('leaves no allergen of the whole recipe behind', async () => {
      const { db } = started();
      const { id } = await newRecipe();
      await db
        .updateTable('recipes')
        .set({ added_allergens: ['fish'] })
        .where('id', '=', id)
        .execute();
      expect((await read(id)).allergens).toMatchObject({
        allergens: ['gluten', 'fish', 'milk', 'celery'],
      });

      // The recipe gives them to its unknown ingredient, so the author has them in front.
      const [milk, flour, bread, salt] = REVIEW.ingredients;
      const seen = { ...bread, savedAllergens: ['fish', 'celery'] };
      expect((await publish(id)).json()).toMatchObject({ code: 'RECIPE_CHANGED' });
      await publish(id, { ...REVIEW, ingredients: [milk, flour, seen, salt] });

      expect((await read(id)).allergens).toMatchObject({ allergens: ['gluten', 'milk', 'celery'] });
    });

    it('answers each refusal with its code, and changes nothing', async () => {
      const { id } = await newRecipe();
      const { id: halfway } = await newRecipe({ ...BODY, steps: [] });

      for (const [target, body, code] of [
        [id, { ...REVIEW, allergensReviewed: false }, 'ALLERGENS_NOT_REVIEWED'],
        [id, { ...REVIEW, ingredients: REVIEW.ingredients.slice(1) }, 'RECIPE_CHANGED'],
        [halfway, REVIEW, 'RECIPE_NOT_PUBLISHABLE'],
      ] as const) {
        const response = await publish(target, body);
        expect(response.json()).toEqual({ statusCode: 409, code });
        expect(await publishedAt(target)).toBeNull();
      }
    });

    it('does not exist for another account, public or not', async () => {
      const { id } = await newRecipe();

      expect((await publish(id, REVIEW, 'bea')).statusCode).toBe(404);
      await publish(id);
      const url = `/recipes/${id}/publication`;
      expect((await call('DELETE', url, undefined, 'bea')).statusCode).toBe(404);
      expect((await call('GET', `/recipes/${id}`, undefined, 'bea')).statusCode).toBe(404);
      expect((await read(id)).published).toBe(true);
      for (const method of ['PUT', 'DELETE'] as const) {
        const response = await call(method, '/recipes/not-an-id/publication', REVIEW);
        expect(response.statusCode).toBe(404);
      }
    });

    it('saves a public recipe only with the box, if its ingredients change', async () => {
      const { id } = await newRecipe();
      await publish(id);
      const other = { ...BODY, ingredients: [{ ...BODY.ingredients[0], name: 'nata' }] };

      expect((await call('PUT', `/recipes/${id}`, { ...BODY, title: 'Otra' })).statusCode).toBe(
        200,
      );
      const refused = await call('PUT', `/recipes/${id}`, other);
      expect(refused.json()).toEqual({ statusCode: 409, code: 'ALLERGENS_NOT_REVIEWED' });
      expect((await read(id)).ingredients).toHaveLength(4);
      const saved = await call('PUT', `/recipes/${id}`, { ...other, allergensReviewed: true });
      expect(saved.json()).toMatchObject({ published: true, ingredients: [{ name: 'nata' }] });
    });

    // The rules look at the recipe that they are about to change: with no lock, publishing would look
    // at the one of before, and make public an ingredient that nobody reviewed.
    it('waits for another version that is being saved, and then looks at that one', async () => {
      const { db } = started();
      const { id } = await newRecipe();

      let publishing: ReturnType<typeof publish> | undefined;
      await db.transaction().execute(async (trx) => {
        await trx.updateTable('recipes').set({ title: 'Otra' }).where('id', '=', id).execute();
        await trx
          .updateTable('recipe_ingredients')
          .set({ name: 'nueces', name_key: 'nueces' })
          .where('recipe_id', '=', id)
          .where('position', '=', 0)
          .execute();
        publishing = publish(id);
        await someoneWaits();
      });

      expect((await publishing)?.json()).toEqual({ statusCode: 409, code: 'RECIPE_CHANGED' });
      expect((await read(id)).published).toBe(false);
    });
  });

  // D-DELETE and D-KEEPPHOTOS: a public recipe stays whole, and belongs to nobody.
  it('stays without its account if it is public, with its photo, and goes if it is private', async () => {
    const { db } = started();
    await insertAccount(db, { id: 'eva-uid', alias: 'eva' });
    const [kept, gone] = [randomUUID(), randomUUID()];
    await db
      .insertInto('recipes')
      .values([
        {
          account_id: 'eva-uid',
          title: 'Pública',
          steps: ['Mezclar'],
          difficulty: 'easy',
          photo_key: kept,
          published_at: new Date(),
        },
        { account_id: 'eva-uid', title: 'Privada', photo_key: gone },
      ])
      .execute();

    await db.deleteFrom('accounts').where('id', '=', 'eva-uid').execute();

    expect(
      await db.selectFrom('recipes').select(['title', 'account_id', 'photo_key']).execute(),
    ).toEqual([{ title: 'Pública', account_id: null, photo_key: kept }]);
    expect(await db.selectFrom('discarded_photos').select('key').execute()).toEqual([
      { key: gone },
    ]);
    await db.deleteFrom('recipes').execute();
    await db.deleteFrom('discarded_photos').execute();
  });

  // The deletion of the account waits for the change to end, and then finds a private recipe.
  it('goes with its account if it was becoming private at that moment', async () => {
    const { db } = started();
    await insertAccount(db, { id: 'iria-uid', alias: 'iria' });
    const { id } = await db
      .insertInto('recipes')
      .values({
        account_id: 'iria-uid',
        title: 'De Iria',
        steps: ['Mezclar'],
        difficulty: 'easy',
        published_at: new Date(),
      })
      .returning('id')
      .executeTakeFirstOrThrow();

    let deletion: Promise<unknown> | undefined;
    await db.transaction().execute(async (trx) => {
      await trx.updateTable('recipes').set({ published_at: null }).where('id', '=', id).execute();
      deletion = db.deleteFrom('accounts').where('id', '=', 'iria-uid').execute();
      await someoneWaits();
    });
    await deletion;

    expect(await db.selectFrom('recipes').select('id').execute()).toEqual([]);
  });

  describe('the tables', () => {
    it.each([
      ['recipes_title_not_blank', { title: ' ' }],
      ['recipes_servings_range', { servings: 51 }],
      ['recipes_active_minutes_range', { active_minutes: 0 }],
      ['recipes_total_minutes_range', { total_minutes: 10_081 }],
      ['recipes_total_not_less_than_active', { active_minutes: 30, total_minutes: 29 }],
      ['recipes_difficulty_known', { difficulty: 'impossible' as never }],
      ['recipes_private_has_account', { account_id: null }],
      ['recipes_public_is_whole', { published_at: new Date(), difficulty: 'easy' as const }],
      ['recipes_public_is_whole', { published_at: new Date(), steps: ['Mezclar'] }],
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
