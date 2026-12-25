import {
  DIFFICULTY_IDS,
  recipeListResponseSchema,
  recipeResponseSchema,
  UNIT_IDS,
} from '@cocotta/contracts';
import { DIFFICULTIES, UNITS } from '@cocotta/domain';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { fakeAccounts, fakeIdentity, identityOf } from '../../../support/fakes.js';
import { fakeRecipeRepository } from '../../../support/recipe-fakes.js';
import { testingAppModule } from '../../../support/testing-app.js';

// The recipes of the session, through the real Fastify adapter, guard, filter and use cases. The
// tables are a stand-in: the integration tests use the real ones, on Postgres.

const ANA = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
const BEA = '0b9d2c4e-1f3a-4d5b-8c6e-7a9f0e1d2c3b';
const UNKNOWN = '11111111-1111-4111-8111-111111111111';

const BODY = {
  title: 'Croquetas de jamón',
  ingredients: [
    { name: 'leche', quantity: 0.5, unit: 'l', note: 'entera', addedAllergens: ['celery'] },
  ],
  steps: ['Remueve.'],
  servings: 6,
  activeMinutes: 75,
  totalMinutes: 270,
  difficulty: 'hard',
  photoAlt: '',
};

describe('/recipes, the recipes of the session', () => {
  let app: NestFastifyApplication;
  let tables: ReturnType<typeof fakeRecipeRepository>;

  beforeEach(async () => {
    tables = fakeRecipeRepository();
    const moduleRef = await testingAppModule({
      identity: fakeIdentity({ ana: identityOf(ANA, true), bea: identityOf(BEA, true) }),
      accounts: fakeAccounts([ANA, BEA]),
      recipes: tables.repository,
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
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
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
  async function newRecipe(): Promise<string> {
    return recipeResponseSchema.parse((await call('POST', '/recipes', BODY)).json()).id;
  }

  it('creates a recipe and answers it as it was stored', async () => {
    const response = await call('POST', '/recipes', BODY);

    expect(response.statusCode).toBe(201);
    expect(recipeResponseSchema.parse(response.json())).toEqual({
      ...BODY,
      id: expect.any(String) as string,
      ingredients: [{ ...BODY.ingredients[0], linked: true, contains: ['milk'], mayContain: [] }],
      allergens: { status: 'declared', allergens: ['milk', 'celery'] },
      photo: null,
      published: false,
    });
  });

  it('publishes it and makes it private again', async () => {
    const id = await newRecipe();
    const url = `/recipes/${id}/publication`;
    const review = {
      allergensReviewed: true,
      ingredients: BODY.ingredients.map(({ name, note, addedAllergens }) => ({
        name,
        note,
        savedAllergens: addedAllergens,
        addedAllergens,
      })),
    };

    const published = await call('PUT', url, review);
    expect(published.statusCode).toBe(200);
    expect(recipeResponseSchema.parse(published.json())).toMatchObject({ id, published: true });
    const refused = await call('PUT', url, { ...review, allergensReviewed: false });
    expect([refused.statusCode, refused.json()]).toEqual([
      409,
      { statusCode: 409, code: 'ALLERGENS_NOT_REVIEWED' },
    ]);
    expect((await call('PUT', url, { ...review, publishedAt: 'now' })).statusCode).toBe(400);
    const hidden = await call('DELETE', url);
    expect([hidden.statusCode, hidden.body]).toEqual([204, '']);
    expect((await call('GET', `/recipes/${id}`)).json()).toMatchObject({ published: false });
  });

  // D-RATELIMIT: the 51st of a day, with when the next place frees, which the web shows as a time.
  it('refuses a recipe past the quota of a day, saying in how many seconds it may', async () => {
    tables.repository.createdInLastDay = () =>
      Promise.resolve([3_599.4, ...Array.from({ length: 49 }, () => 80_000)]);

    const response = await call('POST', '/recipes', BODY);

    expect(response.statusCode).toBe(429);
    expect(response.json()).toEqual({ statusCode: 429, code: 'RECIPES_DAILY_FULL' });
    expect(response.headers['retry-after']).toBe('3600');
  });

  it('reads, replaces, lists and deletes it', async () => {
    const id = await newRecipe();

    expect((await call('GET', `/recipes/${id}`)).statusCode).toBe(200);
    const replaced = await call('PUT', `/recipes/${id}`, { ...BODY, title: 'Croquetas' });
    expect(replaced.statusCode).toBe(200);
    expect(replaced.json()).toMatchObject({ id, title: 'Croquetas' });
    const list = await call('GET', '/recipes');
    expect(recipeListResponseSchema.parse(list.json())).toEqual({
      recipes: [
        {
          id,
          title: 'Croquetas',
          totalMinutes: 270,
          difficulty: 'hard',
          hasSteps: true,
          photo: null,
          published: false,
        },
      ],
      next: null,
      total: 1,
    });
    const deleted = await call('DELETE', `/recipes/${id}`);
    expect([deleted.statusCode, deleted.body]).toEqual([204, '']);
    expect((await call('GET', `/recipes/${id}`)).statusCode).toBe(404);
  });

  it('answers the same for a recipe of someone else as for one that never was', async () => {
    const id = await newRecipe();

    for (const target of [id, UNKNOWN, 'not-an-id']) {
      for (const [method, payload] of [['GET'], ['PUT', BODY], ['DELETE']] as const) {
        const response = await call(method, `/recipes/${target}`, payload, 'bea');
        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({ statusCode: 404, code: 'RECIPE_NOT_FOUND' });
      }
    }
    expect((await call('GET', `/recipes/${id}`)).statusCode).toBe(200);
  });

  it('refuses a recipe that breaks a rule of the domain, with one code', async () => {
    const response = await call('POST', '/recipes', { ...BODY, title: ' ' });

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ statusCode: 400, code: 'RECIPE_INVALID' });
    expect(tables.rows.size).toBe(0);
  });

  it.each([
    ['the id of an account', { ...BODY, accountId: BEA }],
    ['an unknown unit', { ...BODY, ingredients: [{ ...BODY.ingredients[0], unit: 'handful' }] }],
    ['the allergens already worked out', { ...BODY, allergens: { status: 'not_declared' } }],
    [
      'the allergens of an ingredient',
      { ...BODY, ingredients: [{ ...BODY.ingredients[0], contains: [] }] },
    ],
    ['allergens of the whole recipe', { ...BODY, addedAllergens: ['celery'] }],
    ['no steps', { ...BODY, steps: undefined }],
  ])('refuses a body with %s', async (_, body) => {
    const response = await call('POST', '/recipes', body);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ statusCode: 400, code: 'REQUEST_BODY_INVALID' });
    expect(tables.rows.size).toBe(0);
  });

  it.each([
    ['breaks a rule of the domain', { ...BODY, title: ' ' }, 'RECIPE_INVALID'],
    ['names an account', { ...BODY, accountId: BEA }, 'REQUEST_BODY_INVALID'],
  ])('keeps the recipe as it was when the new version %s', async (_, body, code) => {
    const id = await newRecipe();

    const response = await call('PUT', `/recipes/${id}`, body);

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ statusCode: 400, code });
    expect((await call('GET', `/recipes/${id}`)).json()).toMatchObject({ title: BODY.title });
  });

  it('names the units and the levels of the contract as the domain does', () => {
    expect(UNIT_IDS).toEqual(UNITS);
    expect(DIFFICULTY_IDS).toEqual(DIFFICULTIES);
  });
});
