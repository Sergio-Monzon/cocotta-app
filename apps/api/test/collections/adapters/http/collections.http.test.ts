import {
  collectionCoverPageResponseSchema,
  collectionListResponseSchema,
  collectionResponseSchema,
  recipeCollectionsResponseSchema,
} from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { fakeCollectionRepository } from '../../../support/collection-fakes.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../../support/fakes.js';
import { testingAppModule } from '../../../support/testing-app.js';

// The collections of the session, through the real Fastify adapter, guard, filter and use cases. The
// tables are a stand-in: the integration tests use the real ones, on Postgres.

const ANA = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
const BEA = '0b9d2c4e-1f3a-4d5b-8c6e-7a9f0e1d2c3b';
const RECIPE = '22222222-2222-4222-8222-222222222222';
const UNKNOWN = '11111111-1111-4111-8111-111111111111';
const BODY = { name: 'Cenas rápidas', description: 'Entre semana.', public: false };

const NOT_FOUND = { statusCode: 404, code: 'COLLECTION_NOT_FOUND' };

describe('the collections of the session', () => {
  let app: NestFastifyApplication;
  let tables: ReturnType<typeof fakeCollectionRepository>;

  beforeEach(async () => {
    tables = fakeCollectionRepository({
      [RECIPE]: {
        title: 'Croquetas',
        alias: 'bea',
        totalMinutes: 45,
        difficulty: 'easy',
        photoKey: 'croquetas',
        addedAllergens: [],
        ingredients: [
          { linked: true, contains: ['milk'], addedAllergens: [] },
          { linked: false, contains: [], addedAllergens: ['gluten'] },
        ],
        own: false,
        published: true,
      },
    });
    const moduleRef = await testingAppModule({
      identity: fakeIdentity({ ana: identityOf(ANA, true), bea: identityOf(BEA, true) }),
      accounts: fakeAccounts([ANA, BEA]),
      collections: tables.repository,
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  });

  afterEach(async () => {
    await app.close();
  });

  function call(
    method: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE',
    url: string,
    payload?: object,
    token = 'ana',
  ) {
    return app.inject({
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
  const save = (changes: object, recipe = RECIPE) =>
    call('PATCH', `/recipes/${recipe}/collections`, { add: [], remove: [], ...changes });

  it('creates one, tidied, and lists the last one first', async () => {
    const response = await call('POST', '/collections', { ...BODY, name: '  Cenas   rápidas ' });
    expect(response.statusCode).toBe(201);
    const { id } = collectionResponseSchema.parse(response.json());
    expect(response.json()).toEqual({ ...BODY, id, recipeCount: 0, recipes: [], next: null });

    const second = await newCollection({ name: 'Para el horno', public: true });
    const list = await call('GET', '/collections');
    expect(collectionListResponseSchema.parse(list.json())).toEqual({
      collections: [
        { id: second, name: 'Para el horno', public: true, recipeCount: 0 },
        { id, name: 'Cenas rápidas', public: false, recipeCount: 0 },
      ],
    });
  });

  it('refuses a collection with no name, and a body that is not the one of the contract', async () => {
    const nameless = await call('POST', '/collections', { ...BODY, name: ' ' });
    expect([nameless.statusCode, nameless.json()]).toEqual([
      400,
      { statusCode: 400, code: 'COLLECTION_INVALID' },
    ]);
    for (const body of [{ ...BODY, accountId: BEA }, { ...BODY, public: 'yes' }, { name: 'Una' }]) {
      const response = await call('POST', '/collections', body);
      expect(response.json()).toEqual({ statusCode: 400, code: 'REQUEST_BODY_INVALID' });
    }
    expect(tables.rows.size).toBe(0);
  });

  it('replaces it whole, and refuses a name that is not one', async () => {
    const id = await newCollection();
    const next = { name: 'Los domingos', description: '', public: true };

    const response = await call('PUT', `/collections/${id}`, next);
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ ...next, id, recipeCount: 0, recipes: [], next: null });
    const refused = await call('PUT', `/collections/${id}`, { ...next, name: '' });
    expect(refused.json()).toEqual({ statusCode: 400, code: 'COLLECTION_INVALID' });
    expect((await call('GET', `/collections/${id}`)).json()).toMatchObject(next);
  });

  // T7i: the recipe that represents it.
  it('keeps the recipe chosen for its photo until another one is chosen', async () => {
    const id = await newCollection();
    const put = (changes: object) => call('PUT', `/collections/${id}`, { ...BODY, ...changes });

    expect((await put({ cover: RECIPE })).statusCode).toBe(200);
    expect(tables.rows.get(id)).toMatchObject({ name: BODY.name, cover: RECIPE });
    // Without it, the one that was chosen stays.
    expect((await put({ name: 'Los domingos' })).statusCode).toBe(200);
    expect(tables.rows.get(id)).toMatchObject({ name: 'Los domingos', cover: RECIPE });

    for (const cover of ['croquetas', null]) {
      expect((await put({ cover })).json()).toEqual({
        statusCode: 400,
        code: 'REQUEST_BODY_INVALID',
      });
    }
    // A new one has no recipes to choose from.
    const created = await call('POST', '/collections', { ...BODY, cover: RECIPE });
    expect(created.json()).toEqual({ statusCode: 400, code: 'REQUEST_BODY_INVALID' });
  });

  it('lists the recipes that can represent it, each one with its photo', async () => {
    const id = await newCollection();
    await save({ add: [id] });

    const response = await call('GET', `/collections/${id}/covers`);

    expect(response.statusCode).toBe(200);
    expect(collectionCoverPageResponseSchema.parse(response.json())).toEqual({
      covers: [
        {
          id: RECIPE,
          title: 'Croquetas',
          alias: 'bea',
          photo: expect.stringContaining('croquetas') as string,
        },
      ],
      next: null,
    });
    const refused = await call('GET', `/collections/${id}/covers?after=ayer`);
    expect([refused.statusCode, refused.json()]).toEqual([
      400,
      { statusCode: 400, code: 'REQUEST_QUERY_INVALID' },
    ]);
  });

  it('deletes it', async () => {
    const id = await newCollection();

    const response = await call('DELETE', `/collections/${id}`);
    expect([response.statusCode, response.body]).toEqual([204, '']);
    expect((await call('GET', `/collections/${id}`)).json()).toEqual(NOT_FOUND);
  });

  it('answers the same for one of someone else as for one that never was', async () => {
    const id = await newCollection({}, 'bea');

    for (const other of [id, UNKNOWN]) {
      for (const response of [
        await call('GET', `/collections/${other}`),
        await call('PUT', `/collections/${other}`, BODY),
        await call('GET', `/collections/${other}/covers`),
        await call('DELETE', `/collections/${other}`),
        await save({ add: [other] }),
        await save({ remove: [other] }),
      ]) {
        expect([response.statusCode, response.json()]).toEqual([404, NOT_FOUND]);
      }
    }
    expect((await call('GET', '/collections')).json()).toEqual({ collections: [] });
    expect(tables.rows.get(id)).toMatchObject({ name: BODY.name, recipes: [] });
  });

  it('puts a recipe in some, takes it out of others and creates one, all at once', async () => {
    const quick = await newCollection();
    const oven = await newCollection({ name: 'Para el horno', public: true });
    expect((await save({ add: [oven] })).statusCode).toBe(200);

    const response = await save({ add: [quick], remove: [oven], create: ' Los  domingos ' });

    expect(response.statusCode).toBe(200);
    const { collections } = recipeCollectionsResponseSchema.parse(response.json());
    expect(collections).toEqual([
      expect.objectContaining({
        name: 'Los domingos',
        public: false,
        recipeCount: 1,
        hasRecipe: true,
      }),
      { id: oven, name: 'Para el horno', public: true, recipeCount: 0, hasRecipe: false },
      { id: quick, name: 'Cenas rápidas', public: false, recipeCount: 1, hasRecipe: true },
    ]);
    expect((await call('GET', `/recipes/${RECIPE}/collections`)).json()).toEqual({ collections });
  });

  it('shows each recipe with its card, and what is no longer there with nothing', async () => {
    const id = await newCollection();
    await save({ add: [id] });
    tables.rows.get(id)?.recipes.push(UNKNOWN);

    const response = await call('GET', `/collections/${id}`);

    expect(collectionResponseSchema.parse(response.json())).toEqual({
      ...BODY,
      id,
      recipeCount: 2,
      recipes: [
        {
          id: RECIPE,
          recipe: {
            title: 'Croquetas',
            alias: 'bea',
            totalMinutes: 45,
            difficulty: 'easy',
            photo: expect.stringContaining('croquetas') as string,
            allergens: { status: 'declared', allergens: ['gluten', 'milk'] },
            unknownIngredients: 1,
            own: false,
            published: true,
          },
        },
        { id: UNKNOWN, recipe: null },
      ],
      next: null,
    });
  });

  it('refuses to add a recipe that cannot be seen, and still takes it out', async () => {
    const id = await newCollection();
    tables.rows.get(id)?.recipes.push(UNKNOWN);

    for (const changes of [{ add: [id] }, { create: 'Otra' }]) {
      const response = await save(changes, UNKNOWN);
      expect([response.statusCode, response.json()]).toEqual([
        404,
        { statusCode: 404, code: 'RECIPE_NOT_FOUND' },
      ]);
    }
    expect((await save({ remove: [id] }, UNKNOWN)).statusCode).toBe(200);
    expect([...tables.rows.values()].map(({ recipes }) => recipes)).toEqual([[]]);
  });

  it('refuses a new one with no name, and changes that are not the ones of the contract', async () => {
    const id = await newCollection();

    const nameless = await save({ add: [id], create: '  ' });
    expect([nameless.statusCode, nameless.json()]).toEqual([
      400,
      { statusCode: 400, code: 'COLLECTION_INVALID' },
    ]);
    for (const body of [
      { add: [id] },
      { add: [], remove: [], public: true },
      { add: Array.from({ length: 101 }, () => id), remove: [] },
    ]) {
      const response = await call('PATCH', `/recipes/${RECIPE}/collections`, body);
      expect(response.json()).toEqual({ statusCode: 400, code: 'REQUEST_BODY_INVALID' });
    }
    expect(tables.rows.get(id)?.recipes).toEqual([]);
  });

  it('creates 50 in a day, in either place, and says when the next one can be', async () => {
    for (let made = 0; made < 50; made += 1) await newCollection();

    for (const response of [
      await call('POST', '/collections', BODY),
      await save({ create: 'Otra' }),
    ]) {
      expect([response.statusCode, response.json(), response.headers['retry-after']]).toEqual([
        429,
        { statusCode: 429, code: 'COLLECTIONS_DAILY_FULL' },
        '86400',
      ]);
    }
    expect(tables.rows.size).toBe(50);
    // Saving in one that is already there needs no place.
    const [first] = tables.rows.keys();
    expect((await save({ add: [first] })).statusCode).toBe(200);
  });
});
