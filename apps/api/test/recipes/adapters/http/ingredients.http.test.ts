import { ALLERGEN_IDS, ingredientSearchResponseSchema } from '@cocotta/contracts';
import { ALLERGENS } from '@cocotta/domain';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { afterEach, describe, expect, it, vi } from 'vitest';

import {
  INGREDIENT_CATALOG,
  type IngredientCatalog,
} from '../../../../src/recipes/application/ports/ingredient-catalog.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../../support/fakes.js';
import { testingAppModule } from '../../../support/testing-app.js';

// `GET /ingredients`, through the real Fastify adapter, guard, filter and use case. The list is a
// stand-in: the integration tests search in the real one, on Postgres.

const ANA = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';

describe('GET /ingredients', () => {
  let app: NestFastifyApplication | undefined;

  afterEach(async () => {
    await app?.close();
    app = undefined;
  });

  async function get(url: string, token?: string) {
    const search = vi.fn<IngredientCatalog['search']>().mockResolvedValue([
      {
        name: 'Mantequilla',
        matchedName: null,
        contains: ['milk'],
        mayContain: [],
      },
    ]);
    const moduleRef = await testingAppModule({
      identity: fakeIdentity({ ana: identityOf(ANA, true) }),
      accounts: fakeAccounts([ANA]),
    })
      .overrideProvider(INGREDIENT_CATALOG)
      .useValue({ search })
      .compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    const response = await app.inject({
      method: 'GET',
      url,
      headers: token === undefined ? {} : { authorization: `Bearer ${token}` },
    });
    return { response, search };
  }

  it('answers the ingredients of the list that fit the text', async () => {
    const { response, search } = await get('/ingredients?q=Mantequ%C3%ADlla', 'ana');

    expect(response.statusCode).toBe(200);
    expect(ingredientSearchResponseSchema.parse(response.json())).toEqual({
      ingredients: [{ name: 'Mantequilla', matchedName: null, contains: ['milk'], mayContain: [] }],
    });
    expect(search).toHaveBeenCalledExactlyOnceWith('mantequilla', 10);
  });

  it('takes a text of 80 characters, as long as the name of an ingredient can be', async () => {
    const { response, search } = await get(`/ingredients?q=${'a'.repeat(80)}`, 'ana');

    expect(response.statusCode).toBe(200);
    expect(search).toHaveBeenCalledExactlyOnceWith('a'.repeat(80), 10);
  });

  it('asks for a session', async () => {
    const { response, search } = await get('/ingredients?q=sal');

    expect(response.statusCode).toBe(401);
    expect(search).not.toHaveBeenCalled();
  });

  it.each([
    ['no text', '/ingredients'],
    ['two texts', '/ingredients?q=sal&q=pan'],
    ['a text of 81 characters', `/ingredients?q=${'a'.repeat(81)}`],
    ['another parameter', '/ingredients?q=sal&limit=1000'],
  ])('refuses %s with its code, and repeats nothing', async (_, url) => {
    const { response, search } = await get(url, 'ana');

    expect(response.statusCode).toBe(400);
    expect(response.json()).toEqual({ statusCode: 400, code: 'REQUEST_QUERY_INVALID' });
    expect(search).not.toHaveBeenCalled();
  });

  it('names the allergens of the contract as the domain does', () => {
    expect(ALLERGEN_IDS).toEqual(ALLERGENS);
  });
});
