import { meResponseSchema } from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import sharp from 'sharp';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { fakeAccountSettingsStore, settingsOf } from '../../../support/account-settings-fakes.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../../support/fakes.js';
import { fakeObjectStorage, fakePhotoUploads } from '../../../support/photo-fakes.js';
import { testingAppModule } from '../../../support/testing-app.js';

// `PUT /me/photo`, with the real `sharp`. What a photo goes through is that of a recipe, which has its
// own tests: here, that this route takes the same way and shares its limits.

const ANA = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';

describe('PUT /me/photo', () => {
  let app: NestFastifyApplication;
  let storage: ReturnType<typeof fakeObjectStorage>;
  let uploads: ReturnType<typeof fakePhotoUploads>;

  beforeEach(async () => {
    storage = fakeObjectStorage();
    uploads = fakePhotoUploads();
    const moduleRef = await testingAppModule({
      identity: fakeIdentity({ ana: identityOf(ANA, true), new: identityOf(ANA, false) }),
      accounts: fakeAccounts([ANA]),
      accountSettings: fakeAccountSettingsStore({ [ANA]: settingsOf('ana_cocina') }).store,
      storage: storage.storage,
      uploads: uploads.uploads,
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

  const put = (payload: Buffer | string, type = 'application/octet-stream', token = 'ana') =>
    app.inject({
      method: 'PUT',
      url: '/me/photo',
      headers: { authorization: `Bearer ${token}`, 'content-type': type },
      payload,
    });
  const picture = (width = 1000, height = 500) =>
    sharp({ create: { width, height, channels: 3, background: 'red' } })
      .jpeg()
      .toBuffer();

  it('keeps only the small copy, and answers the account with a link to it', async () => {
    const response = await put(await picture(), 'image/jpeg');

    expect(response.statusCode).toBe(200);
    const { alias, avatar } = meResponseSchema.parse(response.json());
    expect(alias).toBe('ana_cocina');
    const [[name, content] = ['', Buffer.alloc(0)], ...others] = [...storage.files];
    expect(name).toMatch(/^[\da-f-]{36}\/small\.webp$/);
    expect(others).toEqual([]);
    expect(avatar).toEqual({ kind: 'photo', photo: `https://storage.example/${name}?signed` });
    expect(await sharp(content).metadata()).toMatchObject({ format: 'webp', width: 480 });
  });

  it('counts in the photos of the day, the same as those of the recipes', async () => {
    await put(await picture());
    expect(uploads.counts.get(ANA)).toHaveLength(1);

    uploads.counts.set(
      ANA,
      Array.from({ length: 100 }, () => 60),
    );
    const response = await put(await picture());

    expect(response.statusCode).toBe(429);
    expect(response.headers['retry-after']).toBe('60');
    expect(response.json()).toEqual({ statusCode: 429, code: 'PHOTOS_DAILY_FULL' });
  });

  it.each([
    ['something that is not an image', 'a text', 'image/jpeg', 415, 'PHOTO_FORMAT_UNSUPPORTED'],
    ['JSON', '{}', 'application/json', 415, 'PHOTO_FORMAT_UNSUPPORTED'],
    ['a broken image', Buffer.from([255, 216, 255, 0]), 'image/jpeg', 422, 'PHOTO_UNREADABLE'],
  ])('refuses %s with its code, and stores nothing', async (_, body, type, statusCode, code) => {
    const response = await put(body, type);

    expect(response.statusCode).toBe(statusCode);
    expect(response.json()).toEqual({ statusCode, code });
    expect(storage.files.size).toBe(0);
  });

  it('refuses an account whose email is not verified yet', async () => {
    const response = await put(await picture(), 'image/jpeg', 'new');

    expect(response.statusCode).toBe(403);
    expect(storage.files.size).toBe(0);
  });
});
