import { Agent, request } from 'node:http';
import { Readable } from 'node:stream';

import { recipeResponseSchema } from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { photoUpload } from '../../../../src/recipes/adapters/http/photo-body.js';
import { CodedError } from '../../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../../src/shared/errors/codes.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../../support/fakes.js';
import { fakeObjectStorage } from '../../../support/photo-fakes.js';
import { testingAppModule } from '../../../support/testing-app.js';

// `/recipes/{id}/photo`, on a real server and with the real `sharp`: a photo is the one body that is
// not JSON. The tables and the storage are stand-ins.

const ANA = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
const BEA = '0b9d2c4e-1f3a-4d5b-8c6e-7a9f0e1d2c3b';
const MB = 1024 * 1024;

const RECIPE = {
  title: 'Croquetas',
  ingredients: [{ name: 'leche', quantity: null, unit: null, note: '' }],
  steps: [],
  servings: null,
  activeMinutes: null,
  totalMinutes: null,
  difficulty: null,
  photoAlt: '',
  addedAllergens: [],
};

describe('/recipes/{id}/photo', () => {
  let app: NestFastifyApplication;
  let url: string;
  let storage: ReturnType<typeof fakeObjectStorage>;
  let photo: Buffer;

  beforeEach(async () => {
    storage = fakeObjectStorage();
    const moduleRef = await testingAppModule({
      identity: fakeIdentity({ ana: identityOf(ANA, true), bea: identityOf(BEA, true) }),
      accounts: fakeAccounts([ANA, BEA]),
      storage: storage.storage,
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    await app.listen(0, '127.0.0.1');
    url = await app.getUrl();
    photo = await sharp({ create: { width: 20, height: 10, channels: 3, background: 'red' } })
      .jpeg()
      .toBuffer();
  });

  afterEach(async () => {
    await app.close();
  });

  const as = (token: string) => ({ authorization: `Bearer ${token}` });
  async function newRecipe(): Promise<string> {
    const response = await fetch(`${url}/recipes`, {
      method: 'POST',
      headers: { ...as('ana'), 'content-type': 'application/json' },
      body: JSON.stringify(RECIPE),
    });
    return recipeResponseSchema.parse(await response.json()).id;
  }
  function put(
    id: string,
    body: string | Uint8Array<ArrayBuffer>,
    headers: Record<string, string> = as('ana'),
  ) {
    return fetch(`${url}/recipes/${id}/photo`, {
      method: 'PUT',
      headers: { 'content-type': 'application/octet-stream', ...headers },
      body,
    });
  }

  it.each(['application/octet-stream', 'image/jpeg', 'image/heic'])(
    'takes a JPEG that arrives as %s, because its content decides',
    async (type) => {
      const id = await newRecipe();

      const response = await put(id, new Uint8Array(photo), { ...as('ana'), 'content-type': type });

      expect(response.status).toBe(200);
      const recipe = recipeResponseSchema.parse(await response.json());
      expect(recipe.photo?.large).toMatch(/^https:\/\/storage\.example\/[\da-f-]{36}\/large\.webp/);
      expect(storage.files.size).toBe(2);
    },
  );

  it('takes the photo out, and answers the same the second time', async () => {
    const id = await newRecipe();
    await put(id, new Uint8Array(photo));

    for (let time = 0; time < 2; time += 1) {
      const response = await fetch(`${url}/recipes/${id}/photo`, {
        method: 'DELETE',
        headers: as('ana'),
      });
      expect(response.status).toBe(204);
    }
  });

  it.each([
    ['something that is not an image', () => 'a text', {}, 415, 'PHOTO_FORMAT_UNSUPPORTED'],
    ['JSON', () => '{}', { 'content-type': 'application/json' }, 415, 'PHOTO_FORMAT_UNSUPPORTED'],
    ['nothing', () => '', {}, 415, 'PHOTO_FORMAT_UNSUPPORTED'],
    ['a broken image', () => new Uint8Array([0xff, 0xd8, 0xff, 0]), {}, 422, 'PHOTO_UNREADABLE'],
    ['more than 10 MB', () => new Uint8Array(10 * MB + 1), {}, 413, 'PHOTO_TOO_LARGE'],
  ])('refuses %s with its code', async (_, body, headers, status, code) => {
    const id = await newRecipe();

    const response = await put(id, body(), { ...as('ana'), ...headers });

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ statusCode: status, code });
    expect(storage.files.size).toBe(0);
  });

  it('answers 404 for the recipe of someone else, and stores nothing', async () => {
    const id = await newRecipe();

    const response = await put(id, new Uint8Array(photo), as('bea'));

    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ statusCode: 404, code: 'RECIPE_NOT_FOUND' });
    expect(storage.files.size).toBe(0);
  });

  // A photo that is refused halfway still has bytes on their way. If nobody took them, the next
  // request of the same browser, over the same connection, would never be answered.
  it.each([
    ['too large', 12 * MB, 413],
    ['of nobody', 9 * MB, 404],
  ])('leaves the connection ready after refusing a photo that is %s', async (_, size, status) => {
    const id = status === 404 ? 'not-an-id' : await newRecipe();
    const agent = new Agent({ keepAlive: true, maxSockets: 1 });
    const send = (method: string, path: string, body?: Buffer) =>
      new Promise<number | undefined>((resolve, reject) => {
        const outgoing = request(
          `${url}${path}`,
          {
            method,
            agent,
            headers: { ...as('ana'), 'content-type': 'application/octet-stream' },
            signal: AbortSignal.timeout(3000),
          },
          (response) => {
            response.resume().on('end', () => {
              resolve(response.statusCode);
            });
          },
        );
        outgoing.on('error', reject).end(body);
      });

    try {
      expect(await send('PUT', `/recipes/${id}/photo`, Buffer.alloc(size))).toBe(status);
      expect(await send('GET', '/health')).toBe(200);
    } finally {
      agent.destroy();
    }
  });

  it('gives back the place of an upload that is cut', async () => {
    const id = await newRecipe();

    // One more than the places of an account.
    for (let time = 0; time < 3; time += 1) {
      const outgoing = request(`${url}/recipes/${id}/photo`, {
        method: 'PUT',
        headers: { ...as('ana'), 'content-type': 'image/jpeg', 'content-length': 1000 },
      });
      outgoing.on('error', () => undefined).write(photo.subarray(0, 100));
      await new Promise((resolve) => setTimeout(resolve, 50));
      outgoing.destroy();
    }

    await vi.waitFor(async () => {
      expect((await put(id, new Uint8Array(photo))).status).toBe(200);
    });
  });

  // Closing the page halfway is not a failure of ours: as a 500, it would go to Sentry.
  it('says that a photo stopped arriving with its own code, and nothing of the connection', async () => {
    const body = new Readable({ read: () => undefined });
    body.push(photo);
    setImmediate(() => body.destroy(new Error('aborted')));

    const readAll = async () => {
      for await (const chunk of photoUpload(body)) expect(chunk.length).toBeGreaterThan(0);
    };
    const error = await readAll().catch((reason: unknown) => reason);

    expect(error).toEqual(new CodedError(CODES.PHOTO_UPLOAD_INCOMPLETE));
    expect((error as Error).cause).toBeUndefined();
  });

  // Fastify knows the types of a body for the whole server, and only this route takes a file.
  it.each([
    ['POST', '/accounts'],
    ['POST', '/recipes'],
    ['PUT', '/recipes/11111111-1111-4111-8111-111111111111'],
    ['PATCH', '/me'],
  ])('refuses a file for %s %s, as before there were photos', async (method, path) => {
    for (const type of ['application/octet-stream', 'image/jpeg']) {
      const response = await fetch(`${url}${path}`, {
        method,
        headers: { ...as('ana'), 'content-type': type },
        body: new Uint8Array(photo),
      });

      expect(response.status).toBe(415);
      expect(await response.json()).toEqual({ statusCode: 415, code: 'CONTENT_TYPE_UNSUPPORTED' });
    }
  });

  it('refuses whoever has no session before it reads the photo', async () => {
    const id = await newRecipe();
    let sent = 0;
    // A body that never ends: an API that read it first would never answer.
    const endless = new ReadableStream<Uint8Array>({
      async pull(controller) {
        await new Promise((resolve) => setTimeout(resolve, 5));
        sent += 1;
        controller.enqueue(new Uint8Array(1024));
      },
    });

    const response = await fetch(`${url}/recipes/${id}/photo`, {
      method: 'PUT',
      headers: { 'content-type': 'application/octet-stream' },
      body: endless,
      duplex: 'half',
      signal: AbortSignal.timeout(5000),
    });

    expect(response.status).toBe(401);
    expect(sent).toBeLessThan(500);
    await response.body?.cancel();
  });
});
