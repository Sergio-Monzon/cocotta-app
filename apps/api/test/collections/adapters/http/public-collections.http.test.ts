import {
  publicCollectionListResponseSchema,
  publicCollectionPageResponseSchema,
  publicCollectionResponseSchema,
  publicProfileResponseSchema,
} from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { fakePublicCollections } from '../../../support/collection-fakes.js';
import { fakePublicRecipes } from '../../../support/public-recipe-fakes.js';
import { testingAppModule } from '../../../support/testing-app.js';

// The collections that anyone reads, with no session. That a private one never comes out is a matter of
// the views: the integration tests prove it.

const OVEN = {
  id: '00000000-0000-4000-8000-000000000001',
  alias: 'marta_cocina',
  name: 'Para el horno',
  description: 'Lo que hago los domingos.',
  recipeCount: 5,
};

/** One with no photo in its recipes. */
const PLAIN = { ...OVEN, id: '00000000-0000-4000-8000-000000000003', name: 'Sin foto' };

const PHOTO_KEY = 'a3b8f1c2-1111-4111-8111-000000000001';
const LINK = `https://storage.example/${PHOTO_KEY}/small.webp?signed`;

const NEXT = `1798040000000000_${OVEN.id}`;

describe('the public collections', () => {
  let app: NestFastifyApplication;
  let recipes: ReturnType<typeof fakePublicRecipes>;
  let collections: ReturnType<typeof fakePublicCollections>;

  beforeEach(async () => {
    recipes = fakePublicRecipes([], null, undefined, ['marta_cocina']);
    collections = fakePublicCollections(
      [
        { ...OVEN, photoKey: PHOTO_KEY },
        { ...PLAIN, photoKey: null },
      ],
      NEXT,
    );
    const moduleRef = await testingAppModule({
      publicRecipes: recipes,
      publicCollections: collections,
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
  const get = (url: string) => app.inject({ method: 'GET', url });

  it('shows one with the alias of its owner, and nothing stores it on its way', async () => {
    const response = await get(`/public/collections/${OVEN.id}`);

    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(publicCollectionResponseSchema.strict().parse(response.json())).toEqual(OVEN);
  });

  it('answers 404 to one that nobody can see', async () => {
    const response = await get('/public/collections/00000000-0000-4000-8000-000000000002');
    expect([response.statusCode, response.json()]).toEqual([
      404,
      { statusCode: 404, code: 'COLLECTION_NOT_FOUND' },
    ]);
  });

  it('lists those of an alias, written in any way, and none of an impossible one', async () => {
    const response = await get('/public/profiles/Marta_Cocina/collections');
    expect(response.headers['cache-control']).toBe('no-store');
    expect(publicCollectionListResponseSchema.parse(response.json())).toEqual({
      collections: [
        { id: OVEN.id, name: OVEN.name, recipeCount: 5, photo: LINK },
        { id: PLAIN.id, name: PLAIN.name, recipeCount: 5, photo: null },
      ],
    });
    for (const alias of ['nadie', 'no vale']) {
      const none = await get(`/public/profiles/${encodeURIComponent(alias)}/collections`);
      expect([none.statusCode, none.json()]).toEqual([200, { collections: [] }]);
    }
  });

  it('lists those of everyone, each one with its alias, and where the next page starts', async () => {
    const response = await get('/public/collections');

    expect(response.statusCode).toBe(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(publicCollectionPageResponseSchema.strict().parse(response.json())).toEqual({
      collections: [
        { id: OVEN.id, alias: 'marta_cocina', name: OVEN.name, recipeCount: 5, photo: LINK },
        { id: PLAIN.id, alias: 'marta_cocina', name: PLAIN.name, recipeCount: 5, photo: null },
      ],
      next: NEXT,
    });
    expect((await get(`/public/collections?after=${NEXT}`)).statusCode).toBe(200);
    expect(collections.asked).toEqual([undefined, NEXT]);
  });

  it.each(['after=ayer', 'after=1798040000000000_not-an-id', 'alias=ana'])(
    'refuses %s, and asks nothing',
    async (query) => {
      const response = await get(`/public/collections?${query}`);
      expect([response.statusCode, response.json()]).toEqual([
        400,
        { statusCode: 400, code: 'REQUEST_QUERY_INVALID' },
      ]);
      expect(collections.asked).toEqual([]);
    },
  );

  it('gives a profile to who has only a public collection', async () => {
    const response = await get('/public/profiles/marta_cocina');
    expect(response.statusCode).toBe(200);
    expect(publicProfileResponseSchema.parse(response.json())).toEqual({
      alias: 'marta_cocina',
      avatar: { kind: 'initial' },
      recipeCount: 0,
    });
    expect((await get('/public/profiles/nadie')).statusCode).toBe(404);
  });

  it('asks for the recipes of a collection', async () => {
    expect((await get(`/public/recipes?collection=${OVEN.id}`)).statusCode).toBe(200);
    expect(recipes.asked).toEqual([expect.objectContaining({ collection: OVEN.id })]);
  });
});
