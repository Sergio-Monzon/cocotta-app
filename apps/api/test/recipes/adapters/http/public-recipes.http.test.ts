import {
  publicProfileResponseSchema,
  publicRecipeListResponseSchema,
  publicRecipeResponseSchema,
  recipeSearchResponseSchema,
} from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { PublicRecipe } from '../../../../src/recipes/application/ports/public-recipes.js';
import { fakePublicRecipes } from '../../../support/public-recipe-fakes.js';
import { testingAppModule } from '../../../support/testing-app.js';

// What anyone reads, with no session, through the real Fastify adapter, guard, filter and use cases.
// That a private recipe never comes out is a matter of the views: the integration tests prove it.

const ID = '00000000-0000-4000-8000-000000000001';
const NEXT = `1798040000000000_${ID}`;

const line = {
  name: 'leche',
  quantity: 0.5,
  unit: 'l',
  note: '',
  addedAllergens: [],
  linked: true,
  contains: ['milk'],
  mayContain: [],
} satisfies PublicRecipe['ingredients'][number];
const water = { ...line, name: 'agua', contains: [] };
const bread = { ...line, name: 'pan de mi pueblo', linked: false, contains: [] };

const RECIPE: PublicRecipe = {
  id: ID,
  alias: 'marta_cocina',
  avatar: { kind: 'drawing', drawing: 'lemon' },
  title: 'Croquetas',
  steps: ['Remueve.'],
  servings: 6,
  activeMinutes: 75,
  totalMinutes: 270,
  difficulty: 'hard',
  photoAlt: '',
  photoKey: null,
  addedAllergens: [],
  ingredients: [line],
};

describe('/public, what anyone reads', () => {
  let app: NestFastifyApplication | undefined;
  let recipes: ReturnType<typeof fakePublicRecipes>;

  async function start(...given: Parameters<typeof fakePublicRecipes>) {
    recipes = fakePublicRecipes(...given);
    const moduleRef = await testingAppModule({ publicRecipes: recipes }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
  }
  const get = async (url: string) => {
    if (app === undefined) throw new Error('The API did not start.');
    return app.inject({ method: 'GET', url });
  };

  const search = async (payload: object) => {
    if (app === undefined) throw new Error('The API did not start.');
    return app.inject({ method: 'POST', url: '/public/recipes/search', payload });
  };

  beforeEach(() => start([RECIPE]));
  afterEach(async () => {
    await app?.close();
  });

  describe('GET /public/recipes/{id}', () => {
    it('answers a recipe with its alias, and nothing about its account', async () => {
      const response = await get(`/public/recipes/${ID}`);

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        id: ID,
        alias: 'marta_cocina',
        avatar: { kind: 'drawing', drawing: 'lemon' },
        title: 'Croquetas',
        steps: ['Remueve.'],
        servings: 6,
        activeMinutes: 75,
        totalMinutes: 270,
        difficulty: 'hard',
        photoAlt: '',
        ingredients: [line],
        allergens: { status: 'declared', allergens: ['milk'] },
        photo: null,
      });
      publicRecipeResponseSchema.parse(response.json());
    });

    it('answers one whose account was deleted, with no alias', async () => {
      await app?.close();
      await start([{ ...RECIPE, alias: null, avatar: null }]);

      expect((await get(`/public/recipes/${ID}`)).json()).toMatchObject({
        alias: null,
        avatar: null,
      });
    });

    it('answers a link to the photo of who published it, and never its name alone', async () => {
      await app?.close();
      await start([{ ...RECIPE, avatar: { kind: 'photo', photoKey: 'a-face' } }]);
      const avatar = {
        kind: 'photo',
        photo: 'https://storage.example/a-face/small.webp?signed',
      };

      const recipe = (await get(`/public/recipes/${ID}`)).json<{ avatar: unknown }>();
      const profile = (await get('/public/profiles/marta_cocina')).json<{ avatar: unknown }>();

      expect(recipe.avatar).toEqual(avatar);
      expect(profile.avatar).toEqual(avatar);
    });

    it.each(['00000000-0000-4000-8000-000000000009', 'not-an-id'])(
      'answers the same 404 for %s',
      async (id) => {
        const response = await get(`/public/recipes/${id}`);

        expect(response.statusCode).toBe(404);
        expect(response.json()).toEqual({ statusCode: 404, code: 'RECIPE_NOT_FOUND' });
      },
    );
  });

  describe('GET /public/recipes', () => {
    it('answers each card, and where the next page starts', async () => {
      await app?.close();
      await start([{ ...RECIPE, photoKey: 'a-photo' }], NEXT);

      const response = await get('/public/recipes');

      expect(response.statusCode).toBe(200);
      expect(publicRecipeListResponseSchema.parse(response.json())).toEqual({
        recipes: [
          {
            id: ID,
            title: 'Croquetas',
            alias: 'marta_cocina',
            totalMinutes: 270,
            difficulty: 'hard',
            photo: expect.stringContaining('a-photo') as string,
            allergens: { status: 'declared', allergens: ['milk'] },
            unknownIngredients: 0,
          },
        ],
        next: NEXT,
      });
      expect(Object.keys(response.json<{ recipes: object[] }>().recipes[0] ?? {})).toHaveLength(8);
    });

    // The four cases of h4.
    it.each([
      ['knows them all, and one has some', [line, water], ['milk'], 0],
      ['knows them all, and none has any', [water], undefined, 0],
      ['does not know one, and another has some', [line, bread], ['milk'], 1],
      ['does not know any', [bread, { ...bread, name: 'mojo' }], undefined, 2],
      [
        'does not know one, whose author says some',
        [{ ...bread, addedAllergens: ['gluten' as const] }],
        ['gluten'],
        1,
      ],
    ])('says what the list %s', async (_case, ingredients, allergens, unknownIngredients) => {
      await app?.close();
      await start([{ ...RECIPE, ingredients }]);

      expect((await get('/public/recipes')).json()).toMatchObject({
        recipes: [
          {
            allergens:
              allergens === undefined
                ? { status: 'not_declared' }
                : { status: 'declared', allergens },
            unknownIngredients,
          },
        ],
      });
    });

    it('asks for what the query says, with the alias as it is stored', async () => {
      await get(`/public/recipes?maxMinutes=30&alias=Marta_Cocina&after=${NEXT}`);
      await get('/public/recipes');

      expect(recipes.asked).toEqual([
        { maxMinutes: 30, alias: 'marta_cocina', after: NEXT },
        { maxMinutes: undefined, alias: undefined, after: undefined },
      ]);
    });

    it('has nothing of an alias that nobody can have', async () => {
      const response = await get('/public/recipes?alias=no%20existe');

      expect(response.json()).toEqual({ recipes: [], next: null });
      expect(recipes.asked).toEqual([]);
    });

    it.each([
      'maxMinutes=0',
      'maxMinutes=-5',
      'maxMinutes=1.5',
      'maxMinutes=media',
      'maxMinutes=99999',
      'maxMinutes=30&maxMinutes=60',
      `alias=${'a'.repeat(81)}`,
      'after=ayer',
      'after=1798040000000000_not-an-id',
      'account=ana-uid',
    ])('refuses ?%s', async (query) => {
      const response = await get(`/public/recipes?${query}`);

      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ statusCode: 400, code: 'REQUEST_QUERY_INVALID' });
    });
  });

  // In the body, because the address of each request stays in the logs of the server, and the allergens
  // that someone leaves out can say something about their health (ADR-0018).
  describe('POST /public/recipes/search', () => {
    const NOTHING = {
      words: undefined,
      maxMinutes: undefined,
      difficulties: undefined,
      without: undefined,
      after: undefined,
    };

    it('answers the cards as the list does, and how many there are in every page', async () => {
      await app?.close();
      await start([RECIPE], NEXT, 34);

      const response = await search({});

      expect(response.statusCode).toBe(200);
      expect(response.headers['cache-control']).toBe('no-store');
      const cards = (await get('/public/recipes')).json<object>();
      expect(recipeSearchResponseSchema.parse(response.json())).toEqual({ ...cards, total: 34 });
    });

    it('asks for everything at once, with the words of the text', async () => {
      await search({
        text: 'Crema de CALABAZA',
        maxMinutes: 30,
        difficulties: ['easy', 'medium'],
        excludedAllergens: ['gluten', 'nuts'],
        after: NEXT,
      });

      expect(recipes.asked).toEqual([
        {
          words: ['crema', 'calabaza'],
          maxMinutes: 30,
          difficulties: ['easy', 'medium'],
          without: ['gluten', 'nuts'],
          after: NEXT,
        },
      ]);
      // How many there are does not depend on the page.
      expect(recipes.counted).toEqual([{ ...recipes.asked[0], after: undefined }]);
    });

    it.each([{}, { text: '' }, { text: '  ' }, { difficulties: [], excludedAllergens: [] }])(
      'narrows nothing with %j',
      async (body) => {
        await search(body);

        expect(recipes.asked).toEqual([NOTHING]);
      },
    );

    it('finds nothing with a text that has no word', async () => {
      const response = await search({ text: '¿?' });

      expect(response.json()).toEqual({ recipes: [], next: null, total: 0 });
      expect(recipes.asked).toEqual([]);
    });

    it.each([
      { text: 'a'.repeat(81) },
      { text: 5 },
      { maxMinutes: 0 },
      { maxMinutes: 1.5 },
      { maxMinutes: '30' },
      { maxMinutes: 10000 },
      { difficulties: ['imposible'] },
      { difficulties: ['easy', 'easy', 'easy', 'easy'] },
      // One that is ignored would show recipes that the person believes to be left out.
      { excludedAllergens: ['trigo'] },
      { excludedAllergens: Array.from({ length: 15 }, () => 'gluten') },
      { after: 'ayer' },
      { account: 'ana-uid' },
    ])('refuses %j', async (body) => {
      const response = await search(body);

      expect(response.statusCode).toBe(400);
      expect(response.json()).toEqual({ statusCode: 400, code: 'REQUEST_BODY_INVALID' });
      expect(recipes.asked).toEqual([]);
    });
  });

  describe('GET /public/profiles/{alias}', () => {
    it('answers the alias as it is stored, and how many recipes it published', async () => {
      const response = await get('/public/profiles/MARTA_cocina');

      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({
        alias: 'marta_cocina',
        avatar: { kind: 'drawing', drawing: 'lemon' },
        recipeCount: 1,
      });
      publicProfileResponseSchema.parse(response.json());
    });

    it.each(['lucia.guisa', 'no%20existe', 'a'])('answers the same 404 for %s', async (alias) => {
      const response = await get(`/public/profiles/${alias}`);

      expect(response.statusCode).toBe(404);
      expect(response.json()).toEqual({ statusCode: 404, code: 'PROFILE_NOT_FOUND' });
    });
  });

  // ADR-0018 § 4: a recipe that becomes private is gone in the next request.
  it.each([
    ['/public/recipes', 200],
    [`/public/recipes/${ID}`, 200],
    ['/public/recipes/not-an-id', 404],
    ['/public/profiles/marta_cocina', 200],
    ['/public/profiles/nadie', 404],
  ])('lets nobody keep a copy of %s', async (url, status) => {
    const response = await get(url);

    expect(response.statusCode).toBe(status);
    expect(response.headers['cache-control']).toBe('no-store');
  });
});
