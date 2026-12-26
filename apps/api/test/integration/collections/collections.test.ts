import { randomUUID } from 'node:crypto';

import {
  collectionCoverPageResponseSchema,
  collectionListResponseSchema,
  collectionResponseSchema,
  publicCollectionListResponseSchema,
  publicCollectionPageResponseSchema,
  publicRecipeListResponseSchema,
  recipeCollectionsResponseSchema,
  type CollectionResponse,
} from '@cocotta/contracts';
import { ingredientKey } from '@cocotta/domain';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Kysely } from 'kysely';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';

import { KyselyCollectionRepository } from '../../../src/collections/adapters/persistence/kysely-collection-repository.js';
import { KyselyPublicCollections } from '../../../src/collections/adapters/persistence/kysely-public-collections.js';
import { KyselyPublicRecipes } from '../../../src/recipes/adapters/persistence/kysely-public-recipes.js';
import type { Database } from '../../../src/shared/database/database.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../support/fakes.js';
import { testingAppModule } from '../../support/testing-app.js';
import { insertAccount } from '../support/accounts.js';
import { createMigratedDatabase, startPostgres } from '../support/postgres.js';

// The collections of the session on a real Postgres, from the request to the row. The worst thing that
// can happen here is that a collection shows a recipe that someone else made private.

const ANA = 'ana-uid';
const BEA = 'bea-uid';
const UNKNOWN = '11111111-1111-4111-8111-111111111111';
const BODY = { name: 'Cenas rápidas', description: '', public: false };

describe('the collections, on a real Postgres', () => {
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
    database = await createMigratedDatabase(container, 'collections');
    const moduleRef = await testingAppModule({
      identity: fakeIdentity({ ana: identityOf(ANA, true), bea: identityOf(BEA, true) }),
      accounts: fakeAccounts([ANA, BEA]),
      collections: new KyselyCollectionRepository(database),
      publicCollections: new KyselyPublicCollections(database),
      publicRecipes: new KyselyPublicRecipes(database),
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

  beforeEach(async () => {
    await insertAccount(started().db, { id: ANA, alias: 'ana' });
    await insertAccount(started().db, { id: BEA, alias: 'bea' });
  });

  afterEach(async () => {
    await database?.deleteFrom('recipes').execute();
    await database?.deleteFrom('accounts').execute();
    await sql`truncate alias_keys cascade`.execute(started().db);
  });

  function call(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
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
  async function newCollection(changes: object = {}, token = 'ana'): Promise<string> {
    const response = await call('POST', '/collections', { ...BODY, ...changes }, token);
    expect(response.statusCode).toBe(201);
    return collectionResponseSchema.parse(response.json()).id;
  }
  /** A recipe with flour, and an ingredient that the list does not know. */
  async function newRecipe({
    of = BEA,
    title = 'Pan',
    published = true,
    photo = null,
  }: {
    of?: string;
    title?: string;
    published?: boolean;
    photo?: string | null;
  } = {}): Promise<string> {
    const { db } = started();
    const { id } = await db
      .insertInto('recipes')
      .values({
        account_id: of,
        title,
        steps: ['Hornea.'],
        difficulty: 'easy',
        total_minutes: 90,
        published_at: published ? new Date() : null,
        photo_key: photo,
      })
      .returning('id')
      .executeTakeFirstOrThrow();
    const known = await db
      .selectFrom('ingredient_names')
      .select('ingredient_id')
      .where('key', '=', ingredientKey('harina de trigo'))
      .executeTakeFirstOrThrow();
    await db
      .insertInto('recipe_ingredients')
      .values(
        [
          { name: 'harina de trigo', ingredient_id: known.ingredient_id, added_allergens: [] },
          { name: 'mezcla', ingredient_id: null, added_allergens: ['nuts' as const] },
        ].map((line, position) => ({
          ...line,
          recipe_id: id,
          position,
          name_key: ingredientKey(line.name),
          quantity: null,
          unit: null,
        })),
      )
      .execute();
    return id;
  }
  const save = (recipe: string, changes: object, token = 'ana') =>
    call('PATCH', `/recipes/${recipe}/collections`, { add: [], remove: [], ...changes }, token);
  const read = async (id: string) =>
    collectionResponseSchema.parse((await call('GET', `/collections/${id}`)).json());
  const listed = async (token = 'ana') =>
    collectionListResponseSchema.parse((await call('GET', '/collections', undefined, token)).json())
      .collections;

  it('keeps every field, changes them all at once and lists the last one first', async () => {
    const quick = await newCollection({ description: 'Entre\n\nsemana.' });
    const oven = await newCollection({ name: 'Para el horno', public: true });

    expect(await read(quick)).toEqual({
      ...BODY,
      id: quick,
      description: 'Entre\n\nsemana.',
      recipeCount: 0,
      recipes: [],
      next: null,
    });
    const next = { name: 'Los domingos', description: 'Con calma.', public: true };
    expect((await call('PUT', `/collections/${quick}`, next)).statusCode).toBe(200);
    expect(await read(quick)).toMatchObject(next);
    expect(await listed()).toEqual([
      { id: oven, name: 'Para el horno', public: true, recipeCount: 0 },
      { id: quick, name: 'Los domingos', public: true, recipeCount: 0 },
    ]);
  });

  it('shows the public recipes of others and its own ones, the last one saved first', async () => {
    const id = await newCollection();
    const bread = await newRecipe();
    const cake = await newRecipe({ of: ANA, title: 'Bizcocho', published: false });
    await save(bread, { add: [id] });
    await save(cake, { add: [id] });

    const card = {
      totalMinutes: 90,
      difficulty: 'easy',
      photo: null,
      allergens: { status: 'declared', allergens: ['gluten', 'nuts'] },
      unknownIngredients: 1,
    };
    expect(await read(id)).toMatchObject({
      recipeCount: 2,
      recipes: [
        {
          id: cake,
          recipe: { ...card, title: 'Bizcocho', alias: 'ana', own: true, published: false },
        },
        { id: bread, recipe: { ...card, title: 'Pan', alias: 'bea', own: false, published: true } },
      ],
    });
  });

  it('leaves a hole, with nothing of it, for what its author hides or deletes', async () => {
    const id = await newCollection();
    const hidden = await newRecipe({ title: 'Un secreto' });
    const deleted = await newRecipe();
    await save(hidden, { add: [id] });
    await save(deleted, { add: [id] });

    const { db } = started();
    await db.updateTable('recipes').set({ published_at: null }).where('id', '=', hidden).execute();
    await db.deleteFrom('recipes').where('id', '=', deleted).execute();

    const response = await call('GET', `/collections/${id}`);
    expect(response.body).not.toContain('secreto');
    expect(response.json()).toMatchObject({
      recipeCount: 2,
      recipes: [
        { id: deleted, recipe: null },
        { id: hidden, recipe: null },
      ],
    });
    // It can only go out, and it does not come back in.
    expect((await save(hidden, { remove: [id] })).statusCode).toBe(200);
    expect((await save(hidden, { add: [id] })).json()).toMatchObject({ code: 'RECIPE_NOT_FOUND' });
    expect((await read(id)).recipes).toEqual([{ id: deleted, recipe: null }]);
  });

  it('shows again one that its author publishes again', async () => {
    const id = await newCollection();
    const bread = await newRecipe();
    await save(bread, { add: [id] });
    const visibility = (published: Date | null) =>
      started()
        .db.updateTable('recipes')
        .set({ published_at: published })
        .where('id', '=', bread)
        .execute();

    await visibility(null);
    expect((await read(id)).recipes[0]?.recipe).toBeNull();
    await visibility(new Date());
    expect((await read(id)).recipes[0]?.recipe).toMatchObject({ title: 'Pan' });
  });

  it('never adds a private recipe of someone else, nor says whether it exists', async () => {
    const id = await newCollection();
    const secret = await newRecipe({ published: false });

    const answers = [];
    // The last one is a character that Postgres refuses in any text.
    for (const recipe of [secret, UNKNOWN, 'nothing', '%00']) {
      const added = await save(recipe, { add: [id] });
      const created = await save(recipe, { create: 'Otra' });
      const asked = await call('GET', `/recipes/${recipe}/collections`);
      answers.push([added.statusCode, added.json(), created.json(), asked.json()]);
    }

    const refused = { statusCode: 404, code: 'RECIPE_NOT_FOUND' };
    const unsaved = {
      collections: [{ id, name: BODY.name, public: false, recipeCount: 0, hasRecipe: false }],
    };
    expect(answers).toEqual([1, 2, 3, 4].map(() => [404, refused, refused, unsaved]));
  });

  it('answers nothing of a collection of someone else, also a public one', async () => {
    const theirs = await newCollection({ public: true }, 'bea');
    const mine = await newCollection();
    const bread = await newRecipe();
    await save(bread, { add: [theirs] }, 'bea');

    for (const id of [theirs, UNKNOWN, 'nothing']) {
      for (const response of [
        await call('GET', `/collections/${id}`),
        await call('PUT', `/collections/${id}`, { ...BODY, cover: bread }),
        await call('GET', `/collections/${id}/covers`),
        await call('DELETE', `/collections/${id}`),
        // The other one is its own, and nothing changes in it either.
        await save(bread, { add: [mine, id] }),
        await save(bread, { add: [mine], remove: [id] }),
        await save(bread, { add: [mine], remove: [id], create: 'Otra' }),
      ]) {
        expect([response.statusCode, response.json()]).toEqual([
          404,
          { statusCode: 404, code: 'COLLECTION_NOT_FOUND' },
        ]);
      }
    }
    expect(await listed()).toEqual([{ id: mine, name: BODY.name, public: false, recipeCount: 0 }]);
    expect(await listed('bea')).toEqual([
      { id: theirs, name: BODY.name, public: true, recipeCount: 1 },
    ]);
  });

  it('puts a recipe in, takes it out and creates one, all in one request', async () => {
    const quick = await newCollection();
    const oven = await newCollection({ name: 'Para el horno' });
    const third = await newCollection({ name: 'Los domingos' });
    const bread = await newRecipe();
    const other = await newRecipe();
    await save(bread, { add: [oven, third] });
    await save(other, { add: [oven] });

    const response = await save(bread, { add: [quick, quick], remove: [oven], create: 'Nueva' });

    const { collections } = recipeCollectionsResponseSchema.parse(response.json());
    expect(collections.map(({ name, recipeCount, hasRecipe }) => [name, recipeCount, hasRecipe]))
      // The other recipe is still in the one that this one leaves, and this one in the one not named.
      .toEqual([
        ['Nueva', 1, true],
        ['Los domingos', 1, true],
        ['Para el horno', 1, false],
        ['Cenas rápidas', 1, true],
      ]);
    // Saving it again, from another tab, changes nothing.
    expect((await save(bread, { add: [quick] })).statusCode).toBe(200);
    expect(await read(quick)).toMatchObject({ recipeCount: 1 });
  });

  // T7e: the same pages as the public lists.
  it('goes through every page once, although recipes are taken out and put back meanwhile', async () => {
    const { db } = started();
    const id = await newCollection();
    const bread = await newRecipe();
    // Several at the same instant and others a microsecond apart, and all but one no longer there.
    const kept = Array.from({ length: 45 }, (_, index) => ({
      collection_id: id,
      recipe_id: index === 30 ? bread : randomUUID(),
      added_at: sql<Date>`${`2026-12-23 10:00:00.${String(Math.floor(index / 3)).padStart(6, '0')}+00`}::timestamptz`,
    }));
    await db.insertInto('collection_recipes').values(kept).execute();
    const page = async (after?: string | null) =>
      (
        await call('GET', `/collections/${id}${after ? `?after=${after}` : ''}`)
      ).json<CollectionResponse>();

    const first = await page();
    expect(first).toMatchObject({ name: BODY.name, recipeCount: 45 });
    expect(first.recipes).toHaveLength(20);
    // The one where the next page starts goes, with another one, and one of them comes back.
    await save(first.recipes.at(-1)?.id ?? '', { remove: [id] });
    await save(bread, { remove: [id] });
    await save(bread, { add: [id] });
    const second = await page(first.next);
    const third = await page(second.next);

    expect(third).toMatchObject({ next: null, recipeCount: 44 });
    const seen = [first, second, third].flatMap(({ recipes }) =>
      recipes.map(({ id: recipe }) => recipe),
    );
    expect(seen).toHaveLength(45);
    expect(new Set(seen)).toEqual(new Set(kept.map(({ recipe_id: recipe }) => recipe)));
    expect((await call('GET', `/collections/${id}?after=ayer`)).json()).toEqual({
      statusCode: 400,
      code: 'REQUEST_QUERY_INVALID',
    });
    expect(
      (await call('GET', `/collections/${id}?after=${first.next ?? ''}`, undefined, 'bea')).json(),
    ).toEqual({ statusCode: 404, code: 'COLLECTION_NOT_FOUND' });
  });

  // T7i: which recipes can represent it, the one that does it now first.
  it('lists the public recipes with a photo, the one that represents it first', async () => {
    const id = await newCollection();
    const secret = randomUUID();
    const recipes = {
      first: await newRecipe({ title: 'La primera', photo: randomUUID() }),
      own: await newRecipe({ title: 'La mía', of: ANA, photo: randomUUID() }),
      last: await newRecipe({ title: 'La última', photo: randomUUID() }),
    };
    const never = [
      await newRecipe({ title: 'Sin foto' }),
      await newRecipe({ title: 'Un secreto', of: ANA, published: false, photo: secret }),
    ];
    const outside = await newRecipe({ title: 'De otra', photo: randomUUID() });
    for (const recipe of [...never, ...Object.values(recipes)]) await save(recipe, { add: [id] });
    const covers = async () => {
      const response = await call('GET', `/collections/${id}/covers`);
      expect(response.body).not.toContain(secret);
      const page = collectionCoverPageResponseSchema.parse(response.json());
      expect(page.next).toBeNull();
      return page.covers.map(({ title, alias }) => [title, alias]);
    };
    const choose = async (cover: string) => {
      const response = await call('PUT', `/collections/${id}`, { ...BODY, cover });
      expect(response.statusCode).toBe(200);
    };
    const [first, own, last] = [
      ['La primera', 'bea'],
      ['La mía', 'ana'],
      ['La última', 'bea'],
    ];

    // Nobody chose: the first one saved, and then the last one saved first, as the collection does.
    expect(await covers()).toEqual([first, last, own]);
    await choose(recipes.own);
    expect(await covers()).toEqual([own, last, first]);
    // One that cannot represent it is as none: neither an error nor a word of whether it exists.
    for (const cover of [...never, outside, UNKNOWN]) {
      await choose(cover);
      expect(await covers()).toEqual([first, last, own]);
    }
  });

  it('goes through every page of them once, also when the chosen one is an old one', async () => {
    const { db } = started();
    const id = await newCollection();
    const kept = [];
    for (let index = 0; index < 45; index += 1) {
      kept.push(await newRecipe({ title: `Receta ${String(index)}`, photo: randomUUID() }));
    }
    await db
      .insertInto('collection_recipes')
      .values(
        kept.map((recipe, index) => ({
          collection_id: id,
          recipe_id: recipe,
          added_at: sql<Date>`${`2026-12-23 10:00:00.${String(Math.floor(index / 3)).padStart(6, '0')}+00`}::timestamptz`,
        })),
      )
      .execute();
    for (const cover of [undefined, kept[7]]) {
      await call('PUT', `/collections/${id}`, { ...BODY, ...(cover && { cover }) });
      const pages = [];
      let after = '';
      do {
        const page = collectionCoverPageResponseSchema.parse(
          (await call('GET', `/collections/${id}/covers${after}`)).json(),
        );
        pages.push(page.covers.map((one) => one.id));
        after = page.next === null ? '' : `?after=${page.next}`;
      } while (after !== '');

      expect(pages.map(({ length }) => length)).toEqual([20, 20, 5]);
      expect(new Set(pages.flat())).toEqual(new Set(kept));
      if (cover !== undefined) expect(pages[0]?.[0]).toBe(cover);
    }
  });

  it('deletes a collection and none of its recipes', async () => {
    const id = await newCollection();
    const bread = await newRecipe({ of: ANA });
    await save(bread, { add: [id] });

    expect((await call('DELETE', `/collections/${id}`)).statusCode).toBe(204);

    const { db } = started();
    expect(await db.selectFrom('collection_recipes').selectAll().execute()).toEqual([]);
    expect(await db.selectFrom('recipes').select('id').execute()).toEqual([{ id: bread }]);
  });

  it('goes with its account, and keeps the public recipes of a deleted one', async () => {
    const mine = await newCollection();
    await newCollection({}, 'bea');
    const bread = await newRecipe();
    await save(bread, { add: [mine] });

    await started().db.deleteFrom('accounts').where('id', '=', BEA).execute();

    expect(await started().db.selectFrom('collections').select('id').execute()).toEqual([
      { id: mine },
    ]);
    expect((await read(mine)).recipes).toMatchObject([
      { id: bread, recipe: { title: 'Pan', alias: null, own: false } },
    ]);
  });

  /**
   * Holds the table of what is saved, runs `start` and lets go once two requests wait. `waiting` waits
   * for that many, so that each request is where it has to be before the next one starts.
   */
  async function whileHeld(start: (waiting: (count: number) => Promise<void>) => Promise<void>) {
    const { db } = started();
    let sayLocked: () => void = () => undefined;
    const locked = new Promise<void>((resolve) => (sayLocked = resolve));
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => (release = resolve));
    const holding = db.transaction().execute(async (trx) => {
      await sql`lock table collection_recipes in exclusive mode`.execute(trx);
      sayLocked();
      await held;
    });
    await locked;
    await start((count) =>
      expect
        .poll(async () => {
          const { rows } = await sql<{ waiting: number }>`
            select count(*)::int as waiting from pg_locks where not granted
          `.execute(db);
          return rows[0]?.waiting;
        })
        .toBe(count),
    );
    release();
    await holding;
  }

  it('waits for a save that is under way before it deletes the collection', async () => {
    const id = await newCollection();
    const bread = await newRecipe();

    const answers: ReturnType<typeof call>[] = [];
    await whileHeld(async (waiting) => {
      answers.push(save(bread, { add: [id] }));
      await waiting(1);
      answers.push(call('DELETE', `/collections/${id}`));
      await waiting(2);
    });

    expect((await Promise.all(answers)).map((answer) => answer.statusCode)).toEqual([200, 204]);
    expect(await started().db.selectFrom('collection_recipes').selectAll().execute()).toEqual([]);
  });

  it('does two saves of the same collections one after the other', async () => {
    const [one, other] = [await newCollection(), await newCollection()];
    const bread = await newRecipe();
    await save(bread, { add: [one, other] });

    // Each one takes out what the other puts in: at once, each would wait for the other for ever.
    const answers: ReturnType<typeof call>[] = [];
    await whileHeld(async (waiting) => {
      answers.push(save(bread, { add: [other], remove: [one] }));
      await waiting(1);
      answers.push(save(bread, { add: [one], remove: [other] }));
      await waiting(2);
    });

    expect((await Promise.all(answers)).map((answer) => answer.statusCode)).toEqual([200, 200]);
    // The last one wins, whole.
    const saved = await started().db.selectFrom('collection_recipes').selectAll().execute();
    expect(saved.map((row) => row.collection_id)).toEqual([one]);
  });

  it('counts only the collections of the last 24 hours in the quota of the day', async () => {
    const { db } = started();
    const row = { account_id: ANA, name: 'Una' };
    await db
      .insertInto('collections')
      .values([
        ...Array.from({ length: 49 }, () => row),
        { ...row, created_at: sql<Date>`now() - interval '25 hours'` },
      ])
      .execute();
    await newCollection();

    const refused = await call('POST', '/collections', BODY);
    expect(refused.json()).toEqual({ statusCode: 429, code: 'COLLECTIONS_DAILY_FULL' });
    const wait = Number(refused.headers['retry-after']);
    expect(wait).toBeGreaterThan(86_000);
    expect(wait).toBeLessThanOrEqual(86_400);
    // Of someone else, there are none.
    await newCollection({}, 'bea');
  });

  it('refuses a blank name, whatever writes it', async () => {
    await expect(
      started().db.insertInto('collections').values({ account_id: ANA, name: '  ' }).execute(),
    ).rejects.toMatchObject({ constraint: 'collections_name_not_blank' });
  });

  describe('for anyone, with no session', () => {
    const get = (url: string) => started().app.inject({ method: 'GET', url });
    const titles = async (id: string) =>
      publicRecipeListResponseSchema
        .parse((await get(`/public/recipes?collection=${id}`)).json())
        .recipes.map(({ title }) => title);

    it('shows a public one with the public recipes in it, also those of other people', async () => {
      const id = await newCollection({ public: true, description: 'Los domingos.' });
      const recipes = [
        await newRecipe({ title: 'De Bea' }),
        await newRecipe({ title: 'De Ana', of: ANA }),
        await newRecipe({ title: 'Un secreto', of: ANA, published: false }),
        await newRecipe({ title: 'Ya no', published: true }),
      ];
      for (const recipe of recipes) await save(recipe, { add: [id] });
      await newRecipe({ title: 'De otro sitio' });
      await started()
        .db.updateTable('recipes')
        .set({ published_at: null })
        .where('title', '=', 'Ya no')
        .execute();

      expect((await get(`/public/collections/${id}`)).json()).toEqual({
        id,
        alias: 'ana',
        name: BODY.name,
        description: 'Los domingos.',
        // Not even how many are hidden.
        recipeCount: 2,
      });
      expect((await titles(id)).sort()).toEqual(['De Ana', 'De Bea']);
      expect((await get('/public/profiles/ana/collections')).json()).toEqual({
        collections: [{ id, name: BODY.name, recipeCount: 2, photo: null }],
      });
      // Its owner still sees the four.
      expect(await read(id)).toMatchObject({ recipeCount: 4 });
    });

    it('never shows a private one, in any route', async () => {
      const id = await newCollection();
      await save(await newRecipe(), { add: [id] });

      const answers = await Promise.all(
        [id, UNKNOWN, 'nothing'].map(async (other) => {
          const response = await get(`/public/collections/${other}`);
          return [response.statusCode, response.body, await titles(other)];
        }),
      );

      expect(answers[0]?.[0]).toBe(404);
      // One that is private and one that never was answer the same, byte by byte.
      expect(answers[1]).toEqual(answers[0]);
      expect(answers[2]).toEqual(answers[0]);
      expect(answers[0]?.[2]).toEqual([]);
      expect((await get('/public/profiles/ana/collections')).json()).toEqual({ collections: [] });
      expect((await get('/public/profiles/ana')).statusCode).toBe(404);
    });

    it('hides it in the next request once it is private again', async () => {
      const id = await newCollection({ public: true });
      await save(await newRecipe(), { add: [id] });
      expect((await get(`/public/collections/${id}`)).statusCode).toBe(200);
      expect(await titles(id)).toEqual(['Pan']);

      await call('PUT', `/collections/${id}`, BODY);

      expect((await get(`/public/collections/${id}`)).statusCode).toBe(404);
      expect(await titles(id)).toEqual([]);
    });

    // D-EXPLORETABS: only its owner sees it until it has one, also with its link.
    it('hides one with no public recipe everywhere, until it has one', async () => {
      const id = await newCollection({ public: true });
      const secret = await newRecipe({ of: ANA, published: false });
      await save(secret, { add: [id] });

      expect((await get('/public/profiles/ana/collections')).json()).toEqual({ collections: [] });
      expect((await get('/public/profiles/ana')).statusCode).toBe(404);
      expect((await get('/public/collections')).json()).toEqual({ collections: [], next: null });
      const hidden = await get(`/public/collections/${id}`);
      const unknown = await get(`/public/collections/${UNKNOWN}`);
      expect([hidden.statusCode, hidden.body]).toEqual([404, unknown.body]);
      expect(await read(id)).toMatchObject({ public: true, recipeCount: 1 });

      await started()
        .db.updateTable('recipes')
        .set({ published_at: new Date() })
        .where('id', '=', secret)
        .execute();

      expect((await get(`/public/collections/${id}`)).json()).toMatchObject({ recipeCount: 1 });
      expect((await get('/public/collections')).json()).toMatchObject({ collections: [{ id }] });
    });

    it('lists those of everyone, the last one created first, and no private one', async () => {
      const bread = await newRecipe();
      const secret = await newRecipe({ of: ANA, published: false });
      const quick = await newCollection({ public: true });
      const hidden = await newCollection();
      const theirs = await newCollection({ public: true, name: 'De Bea' }, 'bea');
      await save(bread, { add: [quick, hidden] });
      await save(secret, { add: [quick] });
      await save(bread, { add: [theirs] }, 'bea');

      expect((await get('/public/collections')).json()).toEqual({
        collections: [
          { id: theirs, alias: 'bea', name: 'De Bea', recipeCount: 1, photo: null },
          { id: quick, alias: 'ana', name: BODY.name, recipeCount: 1, photo: null },
        ],
        next: null,
      });
    });

    // D-COLLECTIONPHOTO: the photo of the first recipe saved, among the public ones that have one.
    it('shows the photo of the first recipe saved, and never that of a private one', async () => {
      const { db } = started();
      const [hidden, early, late] = [randomUUID(), randomUUID(), randomUUID()];
      const recipes = [
        await newRecipe({ title: 'Un secreto', of: ANA, published: false, photo: hidden }),
        await newRecipe({ title: 'Sin foto' }),
        await newRecipe({ title: 'La primera con foto', photo: early }),
        await newRecipe({ title: 'La última', photo: late }),
      ];
      const id = await newCollection({ public: true });
      for (const recipe of recipes) await save(recipe, { add: [id] });
      const photos = async () => {
        const [everyone, ofAna] = await Promise.all(
          ['/public/collections', '/public/profiles/ana/collections'].map(async (url) => {
            const { body } = await get(url);
            expect(body).not.toContain(hidden);
            return publicCollectionListResponseSchema.parse(JSON.parse(body)).collections[0]?.photo;
          }),
        );
        expect(ofAna).toBe(everyone);
        return everyone;
      };
      const hide = (title: string) =>
        db.updateTable('recipes').set({ published_at: null }).where('title', '=', title).execute();

      expect(await photos()).toContain(early);

      // Published again it is the newest in every list, and here still the first one saved.
      await db
        .updateTable('recipes')
        .set({ published_at: new Date(Date.now() + 60_000) })
        .where('title', '=', 'La primera con foto')
        .execute();
      expect(await photos()).toContain(early);

      await hide('La primera con foto');
      expect(await photos()).toContain(late);

      await db.deleteFrom('recipes').where('title', '=', 'La última').execute();
      expect(await photos()).toBeNull();
    });

    it('shows the photo of the recipe that its owner chose, while anyone can see it', async () => {
      const { db } = started();
      const photos = { early: randomUUID(), chosen: randomUUID(), other: randomUUID() };
      const recipes = {
        early: await newRecipe({ title: 'La primera', photo: photos.early }),
        chosen: await newRecipe({ title: 'La elegida', photo: photos.chosen }),
        other: await newRecipe({ title: 'La última', photo: photos.other }),
      };
      const id = await newCollection({ public: true });
      for (const recipe of Object.values(recipes)) await save(recipe, { add: [id] });
      const photo = async () => {
        const { body } = await get('/public/collections');
        // Nobody else learns which one was chosen, nor that one was.
        expect(body).not.toContain(recipes.chosen);
        return publicCollectionListResponseSchema.parse(JSON.parse(body)).collections[0]?.photo;
      };
      const change = (values: { published_at?: Date | null; photo_key?: string | null }) =>
        db.updateTable('recipes').set(values).where('id', '=', recipes.chosen).execute();
      const put = (changes: object) =>
        call('PUT', `/collections/${id}`, { ...BODY, public: true, ...changes });

      await put({ cover: recipes.chosen });
      expect(await photo()).toContain(photos.chosen);
      // Changing something else keeps it.
      await put({ name: 'Los domingos' });
      expect(await photo()).toContain(photos.chosen);

      // Private, with no photo or taken out, the first one saved comes back, and so does it afterwards.
      await change({ published_at: null });
      expect(await photo()).toContain(photos.early);
      await change({ published_at: new Date(), photo_key: null });
      expect(await photo()).toContain(photos.early);
      await change({ photo_key: photos.chosen });
      expect(await photo()).toContain(photos.chosen);
      await save(recipes.chosen, { remove: [id] });
      expect(await photo()).toContain(photos.early);
      await save(recipes.chosen, { add: [id] });
      expect(await photo()).toContain(photos.chosen);

      await db.deleteFrom('recipes').where('id', '=', recipes.chosen).execute();
      expect(await photo()).toContain(photos.early);
    });

    it('goes through every page of them once, although others come and go meanwhile', async () => {
      const { db } = started();
      const bread = await newRecipe();
      // Several at the same instant and others a microsecond apart.
      const kept = Array.from({ length: 45 }, (_, index) => ({
        id: randomUUID(),
        account_id: ANA,
        name: `Colección ${String(index)}`,
        description: '',
        is_public: true,
        created_at: sql<Date>`${`2026-12-23 10:00:00.${String(Math.floor(index / 3)).padStart(6, '0')}+00`}::timestamptz`,
      }));
      await db.insertInto('collections').values(kept).execute();
      await db
        .insertInto('collection_recipes')
        .values(kept.map(({ id }) => ({ collection_id: id, recipe_id: bread })))
        .execute();
      const page = async (after?: string | null) =>
        publicCollectionPageResponseSchema.parse(
          (await get(`/public/collections${after ? `?after=${after}` : ''}`)).json(),
        );

      const first = await page();
      expect(first.collections).toHaveLength(20);
      // The one where the next page starts goes, and a newer one comes.
      await call('DELETE', `/collections/${first.collections.at(-1)?.id ?? ''}`);
      await save(bread, { add: [await newCollection({ public: true })] });
      const second = await page(first.next);
      const third = await page(second.next);

      expect(third.next).toBeNull();
      const seen = [first, second, third].flatMap((one) => one.collections.map(({ id }) => id));
      expect(seen).toHaveLength(45);
      expect(new Set(seen)).toEqual(new Set(kept.map(({ id }) => id)));
    });

    it('gives a profile to who only collects, and lists the last one first', async () => {
      const bread = await newRecipe();
      const quick = await newCollection({ public: true });
      const oven = await newCollection({ public: true, name: 'Para el horno' });
      const theirs = await newCollection({ public: true, name: 'De Bea' }, 'bea');
      await save(bread, { add: [theirs] }, 'bea');
      await save(bread, { add: [quick, oven] });

      expect((await get('/public/profiles/ana')).json()).toEqual({
        alias: 'ana',
        avatar: { kind: 'initial' },
        recipeCount: 0,
      });
      expect((await get('/public/profiles/ana/collections')).json()).toMatchObject({
        collections: [{ id: oven }, { id: quick }],
      });
    });
  });
});
