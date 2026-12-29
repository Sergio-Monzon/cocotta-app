import {
  apiErrorSchema,
  changeAliasRequestSchema,
  collectionCoverPageResponseSchema,
  collectionListResponseSchema,
  collectionRequestSchema,
  collectionResponseSchema,
  healthResponseSchema,
  markResponseSchema,
  ingredientSearchResponseSchema,
  meResponseSchema,
  publicCollectionListResponseSchema,
  publicCollectionPageResponseSchema,
  publicCollectionResponseSchema,
  publicProfileResponseSchema,
  publicRecipeListResponseSchema,
  publicRecipeResponseSchema,
  publishRecipeRequestSchema,
  recipeCollectionsResponseSchema,
  replaceCollectionRequestSchema,
  recipeListResponseSchema,
  recipeRequestSchema,
  recipeResponseSchema,
  recipeSearchRequestSchema,
  recipeSearchResponseSchema,
  replaceRecipeRequestSchema,
  saveInCollectionsRequestSchema,
  signUpRequestSchema,
  signUpResponseSchema,
  todaysMarkResponseSchema,
  updateMeRequestSchema,
} from '@cocotta/contracts';
import { Controller, Delete, Get, Module, Patch } from '@nestjs/common';
import { ApiForbiddenResponse } from '@nestjs/swagger';
import { getApps } from 'firebase-admin/app';
import { describe, expect, it, vi } from 'vitest';

import { API_ERROR } from '../../../src/shared/openapi/authorization.js';
import {
  createOpenApiDocument,
  documentedApi,
  renderOpenApiDocument,
} from '../../../src/shared/openapi/openapi-document.js';

@Controller('things')
class ThingsController {
  @Get(':id')
  read(): void {
    // Only its route matters here.
  }

  @Delete(':id')
  remove(): void {
    // Only its route matters here.
  }

  @Patch(':id/name')
  rename(): void {
    // Only its route matters here.
  }
}

@Module({ controllers: [ThingsController] })
class ThingsModule {}

@Controller('locks')
class LocksController {
  @ApiForbiddenResponse({ description: 'This lock never opens.', schema: API_ERROR })
  @Delete(':id')
  remove(): void {
    // Only its route and its own 403 matter here.
  }
}

@Module({ controllers: [LocksController] })
class LocksModule {}

const ERROR = { $ref: '#/components/schemas/ApiError' };

describe('createOpenApiDocument', () => {
  it('describes GET /health with the schema from the contract', async () => {
    const document = await createOpenApiDocument(documentedApi());

    const contract = healthResponseSchema['~standard'].jsonSchema.output({
      target: 'openapi-3.0',
    });
    expect(document.paths['/health']?.get?.responses['200']).toMatchObject({
      content: { 'application/json': { schema: contract } },
    });
  });

  it('gives the same bytes every time, so the file only changes with the API', async () => {
    const first = renderOpenApiDocument(await createOpenApiDocument(documentedApi()));
    const second = renderOpenApiDocument(await createOpenApiDocument(documentedApi()));

    expect(second).toBe(first);
  });

  it('runs no provider, so it needs no server, database or secret', async () => {
    const connectToDatabase = vi.fn();

    @Module({ providers: [{ provide: 'DATABASE', useFactory: connectToDatabase }] })
    class ModuleThatConnects {}

    await createOpenApiDocument(ModuleThatConnects);

    expect(connectToDatabase).not.toHaveBeenCalled();
  });

  // The routes of the API need the pool and the Firebase app of `forRoot`, which it never creates.
  it('reads the API as it runs without opening its Firebase app', async () => {
    await createOpenApiDocument(documentedApi());

    expect(getApps()).toEqual([]);
  });

  // The ID token of Identity Platform, in `Authorization: Bearer` (ADR-0011).
  it('declares the bearer token, and the body of an error, from the contract', async () => {
    const document = await createOpenApiDocument(documentedApi());

    expect(document.components?.securitySchemes).toEqual({
      bearer: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' },
    });
    expect(document.components?.schemas?.ApiError).toEqual(
      apiErrorSchema['~standard'].jsonSchema.output({ target: 'openapi-3.0' }),
    );
  });

  // The web sends what `signUpRequestSchema` describes, and its client is generated from here.
  it('describes POST /accounts with the schemas of the contract, its errors and no token', async () => {
    const document = await createOpenApiDocument(documentedApi());
    const signUp = document.paths['/accounts']?.post;

    expect(signUp?.requestBody).toMatchObject({
      required: true,
      content: {
        'application/json': {
          schema: signUpRequestSchema['~standard'].jsonSchema.input({ target: 'openapi-3.0' }),
        },
      },
    });
    expect(signUp?.responses['201']).toMatchObject({
      content: {
        'application/json': {
          schema: signUpResponseSchema['~standard'].jsonSchema.output({ target: 'openapi-3.0' }),
        },
      },
    });
    for (const status of ['400', '409', '410', '503']) {
      expect(signUp?.responses[status]).toMatchObject({
        content: { 'application/json': { schema: ERROR } },
      });
    }
    expect(signUp?.security).toEqual([]);
  });

  // The account of the session: the web reads it and changes it with the schemas of the contract.
  it('describes /me with the schemas of the contract, and asks for the token', async () => {
    const document = await createOpenApiDocument(documentedApi());
    const read = document.paths['/me']?.get;
    const update = document.paths['/me']?.patch;
    const account = {
      content: {
        'application/json': {
          schema: meResponseSchema['~standard'].jsonSchema.output({ target: 'openapi-3.0' }),
        },
      },
    };

    expect(read?.responses['200']).toMatchObject(account);
    expect(update?.responses['200']).toMatchObject(account);
    expect(update?.requestBody).toMatchObject({
      required: true,
      content: {
        'application/json': {
          schema: updateMeRequestSchema['~standard'].jsonSchema.input({ target: 'openapi-3.0' }),
        },
      },
    });
    expect(update?.responses['400']).toMatchObject({
      content: { 'application/json': { schema: ERROR } },
    });
    expect(read?.security).toEqual([{ bearer: [] }]);
    expect(update?.security).toEqual([{ bearer: [] }]);
    // `GET /me` is the one route that an unverified email may call (D-PASSWORD).
    expect(read?.responses).not.toHaveProperty('403');
    expect(update?.responses).toHaveProperty('403');
  });

  it('describes PUT /me/photo with a file, the account and every refusal', async () => {
    const document = await createOpenApiDocument(documentedApi());
    const photo = document.paths['/me/photo']?.put;

    expect(photo?.requestBody).toMatchObject({
      required: true,
      content: { 'application/octet-stream': { schema: { type: 'string', format: 'binary' } } },
    });
    expect(photo?.responses['200']).toMatchObject({
      content: {
        'application/json': {
          schema: meResponseSchema['~standard'].jsonSchema.output({ target: 'openapi-3.0' }),
        },
      },
    });
    for (const status of ['403', '408', '413', '415', '422', '429', '503']) {
      expect(photo?.responses[status]).toMatchObject({
        content: { 'application/json': { schema: ERROR } },
      });
    }
  });

  // D-FRESHSESSION: the change of alias says that a revoked session is refused too.
  it('describes PATCH /me/alias with its contract, its conflicts and a fresh session', async () => {
    const document = await createOpenApiDocument(documentedApi());
    const changeAlias = document.paths['/me/alias']?.patch;

    expect(changeAlias?.requestBody).toMatchObject({
      required: true,
      content: {
        'application/json': {
          schema: changeAliasRequestSchema['~standard'].jsonSchema.input({
            target: 'openapi-3.0',
          }),
        },
      },
    });
    expect(changeAlias?.responses['200']).toMatchObject({
      content: {
        'application/json': {
          schema: meResponseSchema['~standard'].jsonSchema.output({ target: 'openapi-3.0' }),
        },
      },
    });
    for (const status of ['400', '403', '409', '503']) {
      expect(changeAlias?.responses[status]).toMatchObject({
        content: { 'application/json': { schema: ERROR } },
      });
    }
    expect(changeAlias?.responses['401']).toMatchObject({
      description: expect.stringContaining('revoked') as string,
    });
    // D-READMEALIAS: the 403 of the route and that of the guard, in one description.
    expect(changeAlias?.responses['403']).toMatchObject({
      description: expect.stringMatching(/ACCOUNT_PROTECTED.*not verified its email/) as string,
    });
    expect(changeAlias?.security).toEqual([{ bearer: [] }]);
  });

  // D-DELETE, D-DELETERECENT, D-DELETEAPI: 204 with no body, and each refusal with its reason.
  it('describes DELETE /me with no body, a revoked session, and each of its three 403', async () => {
    const document = await createOpenApiDocument(documentedApi());
    const remove = document.paths['/me']?.delete;

    expect(Object.keys(remove?.responses ?? {}).sort()).toEqual([
      '204',
      '401',
      '403',
      '429',
      '503',
    ]);
    expect(remove?.responses['204']).not.toHaveProperty('content');
    expect(remove?.requestBody).toBeUndefined();
    for (const status of ['401', '403', '503']) {
      expect(remove?.responses[status]).toMatchObject({
        content: { 'application/json': { schema: ERROR } },
      });
    }
    expect(remove?.responses['401']).toMatchObject({
      description: expect.stringContaining('revoked') as string,
    });
    expect(remove?.responses['403']).toMatchObject({
      description: expect.stringMatching(
        /ACCOUNT_PROTECTED.*not verified its email.*SIGN_IN_NOT_RECENT/,
      ) as string,
    });
    // Its own 503, with the two deletions at once, and then the guard's, which keeps the capitals
    // of «Identity Platform».
    expect(remove?.responses['503']).toMatchObject({
      description: expect.stringMatching(
        /ACCOUNT_DELETION_BUSY.*Or Identity Platform did not answer, so the token could not be verified\.$/,
      ) as string,
    });
    expect(remove?.security).toEqual([{ bearer: [] }]);
  });

  // The guard's 503 keeps the words that the document already published for every route.
  it('describes GET /ingredients with its query, its contract and its error', async () => {
    const document = await createOpenApiDocument(documentedApi());
    const search = document.paths['/ingredients']?.get;

    expect(search?.parameters).toEqual([
      { name: 'q', in: 'query', required: true, schema: { type: 'string', maxLength: 80 } },
    ]);
    expect(search?.responses['200']).toMatchObject({
      content: {
        'application/json': {
          schema: ingredientSearchResponseSchema['~standard'].jsonSchema.output({
            target: 'openapi-3.0',
          }),
        },
      },
    });
    expect(search?.responses['400']).toMatchObject({
      content: { 'application/json': { schema: ERROR } },
    });
    expect(Object.keys(search?.responses ?? {}).sort()).toEqual([
      '200',
      '400',
      '401',
      '403',
      '429',
      '503',
    ]);
  });

  it('describes the recipes of the session with their contracts and their errors', async () => {
    const document = await createOpenApiDocument(documentedApi());
    const recipes = document.paths['/recipes'];
    const recipe = document.paths['/recipes/{id}'];
    const publication = document.paths['/recipes/{id}/publication'];
    const json = (schema: typeof recipeResponseSchema | typeof recipeListResponseSchema) => ({
      content: {
        'application/json': {
          schema: schema['~standard'].jsonSchema.output({ target: 'openapi-3.0' }),
        },
      },
    });

    expect(recipes?.get?.responses['200']).toMatchObject(json(recipeListResponseSchema));
    expect(recipes?.post?.responses['201']).toMatchObject(json(recipeResponseSchema));
    expect(recipe?.get?.responses['200']).toMatchObject(json(recipeResponseSchema));
    expect(recipe?.put?.responses['200']).toMatchObject(json(recipeResponseSchema));
    expect(publication?.put?.responses['200']).toMatchObject(json(recipeResponseSchema));
    for (const [operation, request] of [
      [recipes?.post, recipeRequestSchema],
      [recipe?.put, replaceRecipeRequestSchema],
      [publication?.put, publishRecipeRequestSchema],
    ] as const) {
      expect(operation?.requestBody).toMatchObject({
        content: {
          'application/json': {
            schema: request['~standard'].jsonSchema.input({ target: 'openapi-3.0' }),
          },
        },
      });
      expect(operation?.responses['400']).toBeDefined();
    }
    for (const operation of [recipe?.put, publication?.put]) {
      expect(operation?.responses['409']).toMatchObject({
        content: { 'application/json': { schema: ERROR } },
      });
    }
    for (const operation of [
      recipe?.get,
      recipe?.put,
      recipe?.delete,
      publication?.put,
      publication?.delete,
    ]) {
      expect(operation?.responses['404']).toMatchObject({
        content: { 'application/json': { schema: ERROR } },
      });
    }
  });

  it('describes the marks of the session with their contracts and their errors', async () => {
    const document = await createOpenApiDocument(documentedApi());

    for (const [method, path, right, response, statuses] of [
      ['get', '/recipes/{id}/marks', '200', todaysMarkResponseSchema, []],
      ['post', '/recipes/{id}/marks', '201', markResponseSchema, ['404', '409']],
      ['delete', '/recipes/{id}/marks/{day}', '204', undefined, ['409']],
    ] as const) {
      const operation = document.paths[path]?.[method];
      expect(Object.keys(operation?.responses ?? {}).sort(), `${method} ${path}`).toEqual(
        [right, ...statuses, '401', '403', '429', '503'].sort(),
      );
      // The day comes from the clock of the API, never from the request.
      expect(operation?.requestBody).toBeUndefined();
      if (response !== undefined) {
        expect(operation?.responses[right]).toMatchObject({
          content: {
            'application/json': {
              schema: response['~standard'].jsonSchema.output({ target: 'openapi-3.0' }),
            },
          },
        });
      }
    }
  });

  it('describes the collections of the session with their contracts and their errors', async () => {
    const document = await createOpenApiDocument(documentedApi());

    for (const [method, path, response, request, statuses] of [
      ['get', '/collections', collectionListResponseSchema, undefined, []],
      ['post', '/collections', collectionResponseSchema, collectionRequestSchema, ['400']],
      ['get', '/collections/{id}', collectionResponseSchema, undefined, ['400', '404']],
      [
        'put',
        '/collections/{id}',
        collectionResponseSchema,
        replaceCollectionRequestSchema,
        ['400', '404'],
      ],
      [
        'get',
        '/collections/{id}/covers',
        collectionCoverPageResponseSchema,
        undefined,
        ['400', '404'],
      ],
      ['delete', '/collections/{id}', undefined, undefined, ['404']],
      ['get', '/recipes/{id}/collections', recipeCollectionsResponseSchema, undefined, []],
      [
        'patch',
        '/recipes/{id}/collections',
        recipeCollectionsResponseSchema,
        saveInCollectionsRequestSchema,
        ['400', '404'],
      ],
    ] as const) {
      const operation = document.paths[path]?.[method];
      const right = method === 'post' ? '201' : method === 'delete' ? '204' : '200';
      expect(Object.keys(operation?.responses ?? {}).sort(), `${method} ${path}`).toEqual(
        [right, ...statuses, '401', '403', '429', '503'].sort(),
      );
      if (response !== undefined) {
        expect(operation?.responses[right]).toMatchObject({
          content: {
            'application/json': {
              schema: response['~standard'].jsonSchema.output({ target: 'openapi-3.0' }),
            },
          },
        });
      }
      if (request !== undefined) {
        expect(operation?.requestBody).toMatchObject({
          content: {
            'application/json': {
              schema: request['~standard'].jsonSchema.input({ target: 'openapi-3.0' }),
            },
          },
        });
      }
    }
  });

  it('describes what anyone reads, with no token and its own errors', async () => {
    const document = await createOpenApiDocument(documentedApi());

    for (const [path, schema, statuses] of [
      ['/public/recipes', publicRecipeListResponseSchema, ['200', '400', '429']],
      ['/public/recipes/{id}', publicRecipeResponseSchema, ['200', '404', '429']],
      ['/public/profiles/{alias}', publicProfileResponseSchema, ['200', '404', '429']],
      ['/public/profiles/{alias}/collections', publicCollectionListResponseSchema, ['200', '429']],
      ['/public/collections', publicCollectionPageResponseSchema, ['200', '400', '429']],
      ['/public/collections/{id}', publicCollectionResponseSchema, ['200', '404', '429']],
    ] as const) {
      const operation = document.paths[path]?.get;
      expect(operation?.security).toEqual([]);
      expect(operation?.responses['200']).toMatchObject({
        content: {
          'application/json': {
            schema: schema['~standard'].jsonSchema.output({ target: 'openapi-3.0' }),
          },
        },
      });
      expect(Object.keys(operation?.responses ?? {}).sort()).toEqual(statuses);
    }
    expect(document.paths['/public/recipes']?.get?.parameters).toMatchObject([
      { name: 'maxMinutes', in: 'query', required: false, schema: { type: 'string' } },
      { name: 'alias', in: 'query', required: false },
      { name: 'collection', in: 'query', required: false },
      { name: 'after', in: 'query', required: false },
    ]);
    expect(document.paths['/public/collections']?.get?.parameters).toMatchObject([
      { name: 'after', in: 'query', required: false },
    ]);
  });

  it('describes the search, whose filters go in the body and never in the address', async () => {
    const document = await createOpenApiDocument(documentedApi());
    const search = document.paths['/public/recipes/search']?.post;

    expect(search?.security).toEqual([]);
    expect(search?.parameters ?? []).toEqual([]);
    expect(search?.requestBody).toMatchObject({
      content: {
        'application/json': {
          schema: recipeSearchRequestSchema['~standard'].jsonSchema.input({
            target: 'openapi-3.0',
          }),
        },
      },
    });
    expect(search?.responses['200']).toMatchObject({
      content: {
        'application/json': {
          schema: recipeSearchResponseSchema['~standard'].jsonSchema.output({
            target: 'openapi-3.0',
          }),
        },
      },
    });
    expect(Object.keys(search?.responses ?? {}).sort()).toEqual(['200', '400', '429']);
  });

  // D-RATELIMIT: any route but /health refuses whoever sends too much, with or without a session.
  it('documents the 429 of the limits on every route but /health', async () => {
    const document = await createOpenApiDocument(documentedApi());
    for (const [path, item] of Object.entries(document.paths)) {
      for (const operation of Object.values(item)) {
        if (typeof operation !== 'object' || operation === null || !('responses' in operation)) {
          continue;
        }
        const responses = (operation as { responses: Record<string, unknown> }).responses;
        expect(Object.hasOwn(responses, '429'), path).toBe(path !== '/health');
      }
    }
    expect(document.paths['/recipes']?.post?.responses['429']).toMatchObject({
      description: expect.stringContaining('RECIPES_DAILY_FULL') as string,
    });
    expect(document.paths['/recipes']?.post?.responses['429']).toMatchObject({
      description: expect.stringContaining('REQUESTS_TOO_FAST') as string,
    });
  });

  it('documents the 503 of the guard with its published words', async () => {
    const document = await createOpenApiDocument(documentedApi());

    expect(document.paths['/me']?.get?.responses['503']).toMatchObject({
      description: 'Identity Platform did not answer, so the token could not be verified.',
    });
  });

  it('says that /health needs no token, as the matrix does', async () => {
    const document = await createOpenApiDocument(documentedApi());

    expect(document.paths['/health']?.get?.security).toEqual([]);
    expect(Object.keys(document.paths['/health']?.get?.responses ?? {})).toEqual(['200']);
  });

  // The matrix is where each endpoint says what it needs, so the document takes it from there.
  it('asks for the token and documents the answers of the guard on every endpoint that is not public', async () => {
    const document = await createOpenApiDocument(ThingsModule, [
      { method: 'GET', path: '/things/{id}', access: 'signed-in' },
      { method: 'DELETE', path: '/things/{id}', access: 'verified' },
      { method: 'PATCH', path: '/things/{id}/name', access: 'fresh-session' },
    ]);

    const read = document.paths['/things/{id}']?.get;
    const remove = document.paths['/things/{id}']?.delete;
    const rename = document.paths['/things/{id}/name']?.patch;
    expect(read?.security).toEqual([{ bearer: [] }]);
    expect(remove?.security).toEqual([{ bearer: [] }]);
    expect(rename?.security).toEqual([{ bearer: [] }]);
    expect(read?.responses).toMatchObject({
      401: { content: { 'application/json': { schema: ERROR } } },
      503: { content: { 'application/json': { schema: ERROR } } },
    });
    // Only a route that asks for a verified email can answer 403 (D-PASSWORD).
    expect(read?.responses).not.toHaveProperty('403');
    expect(remove?.responses).toMatchObject({
      401: { content: { 'application/json': { schema: ERROR } } },
      403: { content: { 'application/json': { schema: ERROR } } },
      503: { content: { 'application/json': { schema: ERROR } } },
    });
    // D-FRESHSESSION: a verified email too, and its 401 also says that the session was revoked.
    expect(rename?.responses).toMatchObject({
      401: {
        description: expect.stringContaining('revoked') as string,
        content: { 'application/json': { schema: ERROR } },
      },
      403: { content: { 'application/json': { schema: ERROR } } },
      503: { content: { 'application/json': { schema: ERROR } } },
    });
    expect(remove?.responses['401']).not.toMatchObject({
      description: expect.stringContaining('revoked') as string,
    });
    // Only `recent-sign-in` speaks of the sign-in (D-DELETEAPI).
    for (const operation of [remove, rename]) {
      expect(operation?.responses['403']).not.toMatchObject({
        description: expect.stringContaining('SIGN_IN_NOT_RECENT') as string,
      });
    }
  });

  // D-DELETEAPI: everything that `fresh-session` documents, and the sign-in that is not recent.
  it('documents a revoked session and a sign-in that is not recent on a recent-sign-in endpoint', async () => {
    const document = await createOpenApiDocument(LocksModule, [
      { method: 'DELETE', path: '/locks/{id}', access: 'recent-sign-in' },
    ]);
    const remove = document.paths['/locks/{id}']?.delete;

    expect(remove?.security).toEqual([{ bearer: [] }]);
    expect(remove?.responses['401']).toMatchObject({
      description: expect.stringContaining('revoked') as string,
    });
    expect(remove?.responses['403']).toEqual({
      description:
        'This lock never opens. Or the account has not verified its email yet (D-PASSWORD), ' +
        'or its last sign-in was more than 5 minutes ago (SIGN_IN_NOT_RECENT, D-DELETERECENT).',
      content: { 'application/json': { schema: ERROR } },
    });
    expect(remove?.responses['503']).toMatchObject({
      content: { 'application/json': { schema: ERROR } },
    });
  });

  // A route can answer 403 for a reason of its own, as `PATCH /me/alias` does (D-READMEALIAS): the
  // guard adds its own reason to that answer, and never takes the route's away.
  it('keeps the 403 that a route documents, and adds the one of the guard', async () => {
    const document = await createOpenApiDocument(LocksModule, [
      { method: 'DELETE', path: '/locks/{id}', access: 'verified' },
    ]);

    expect(document.paths['/locks/{id}']?.delete?.responses['403']).toEqual({
      description:
        'This lock never opens. Or the account has not verified its email yet (D-PASSWORD).',
      content: { 'application/json': { schema: ERROR } },
    });
  });

  // So that `pnpm openapi:generate` cannot write a document with an endpoint that nobody decided on.
  it('fails, naming it, for an endpoint that is not in the matrix', async () => {
    await expect(
      createOpenApiDocument(ThingsModule, [
        { method: 'GET', path: '/things/{id}', access: 'verified' },
      ]),
    ).rejects.toThrow('DELETE /things/{id} is not in the authorization matrix');
  });
});
