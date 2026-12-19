import { recipeListResponseSchema, recipeResponseSchema } from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Kysely } from 'kysely';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  ACCOUNT_PHOTOS,
  type AccountPhotos,
} from '../../../src/accounts/application/ports/account-photos.js';
import { KyselyDiscardedPhotos } from '../../../src/recipes/adapters/persistence/kysely-discarded-photos.js';
import { KyselyRecipeRepository } from '../../../src/recipes/adapters/persistence/kysely-recipe-repository.js';
import { S3ObjectStorage } from '../../../src/recipes/adapters/storage/s3-object-storage.js';
import type { ObjectStorage } from '../../../src/recipes/application/ports/object-storage.js';
import type { Clock } from '../../../src/shared/clock/clock.js';
import type { Database } from '../../../src/shared/database/database.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../support/fakes.js';
import { testingAppModule } from '../../support/testing-app.js';
import { insertAccount } from '../support/accounts.js';
import { startPhotoStorage, type PhotoStorageContainer } from '../support/photo-storage.js';
import { createMigratedDatabase, startPostgres } from '../support/postgres.js';

// The photos from the request to the file (ADR-0016): a real Postgres, with the trigger that
// discards them, the storage of Compose and `sharp`. Only who sends each request is a stand-in.

const ANA = 'ana-uid';
const BEA = 'bea-uid';
const MINUTE = 60 * 1000;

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

describe('the photos of the recipes, on Postgres and the storage of Compose', () => {
  let postgres: StartedPostgreSqlContainer | undefined;
  let photos: PhotoStorageContainer | undefined;
  let database: Kysely<Database> | undefined;
  let app: NestFastifyApplication | undefined;
  let real: S3ObjectStorage;
  let photo: Buffer;
  let now = new Date();
  let broken = false;
  const clock: Clock = { now: () => now };
  const down = () => Promise.reject(new CodedError(CODES.PHOTO_STORAGE_UNAVAILABLE));
  /** The real storage, until a test says that it does not answer. */
  const storage: ObjectStorage = {
    put: (name, content) => (broken ? down() : real.put(name, content)),
    delete: (name) => (broken ? down() : real.delete(name)),
    signedUrl: (name) => real.signedUrl(name),
  };

  function started() {
    if (database === undefined || app === undefined || photos === undefined) {
      throw new Error('beforeAll did not finish.');
    }
    return { db: database, app, photos };
  }

  beforeAll(async () => {
    [postgres, photos] = await Promise.all([startPostgres(), startPhotoStorage()]);
    real = new S3ObjectStorage(photos.settings, clock, () => undefined);
    database = await createMigratedDatabase(postgres, 'photos');
    await insertAccount(database, { id: ANA, alias: 'ana' });
    await insertAccount(database, { id: BEA, alias: 'bea' });
    const moduleRef = await testingAppModule({
      identity: fakeIdentity({ ana: identityOf(ANA, true), bea: identityOf(BEA, true) }),
      accounts: fakeAccounts([ANA, BEA]),
      recipes: new KyselyRecipeRepository(database),
      discarded: new KyselyDiscardedPhotos(database),
      storage,
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    photo = await sharp({ create: { width: 2000, height: 1000, channels: 3, background: 'red' } })
      .withExifMerge({
        IFD0: { Make: 'A phone' },
        IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '40/1 25/1 0/1' },
      })
      .jpeg()
      .toBuffer();
  });

  afterAll(async () => {
    await app?.close();
    await database?.destroy();
    await Promise.all([postgres?.stop(), photos?.container.stop()]);
  });

  beforeEach(async () => {
    broken = false;
    now = new Date();
    const { db } = started();
    await db.deleteFrom('recipes').execute();
    for (const key of await new KyselyDiscardedPhotos(db).due(1000)) {
      await real.delete(`${key}/large.webp`);
      await real.delete(`${key}/small.webp`);
    }
    await db.deleteFrom('discarded_photos').execute();
  });

  function call(
    method: 'GET' | 'POST' | 'PUT' | 'DELETE',
    url: string,
    payload?: object | Buffer,
    token = 'ana',
  ) {
    return started().app.inject({
      method,
      url,
      headers: {
        authorization: `Bearer ${token}`,
        ...(Buffer.isBuffer(payload) ? { 'content-type': 'application/octet-stream' } : {}),
      },
      ...(payload === undefined ? {} : { payload }),
    });
  }
  async function newRecipe(token = 'ana'): Promise<string> {
    const response = await call('POST', '/recipes', RECIPE, token);
    return recipeResponseSchema.parse(response.json()).id;
  }
  async function putPhoto(id: string, token = 'ana') {
    const response = await call('PUT', `/recipes/${id}/photo`, photo, token);
    expect(response.statusCode).toBe(200);
    const links = recipeResponseSchema.parse(response.json()).photo;
    if (links === null) throw new Error('The recipe has no photo.');
    return links;
  }
  const notes = async () => await started().db.selectFrom('discarded_photos').selectAll().execute();

  it('stores two copies with no metadata, and never the original', async () => {
    const links = await putPhoto(await newRecipe());

    expect(await started().photos.files()).toHaveLength(2);
    for (const [link, width] of [
      [links.large, 1600],
      [links.small, 480],
    ] as const) {
      const response = await fetch(link);
      expect(response.status).toBe(200);
      expect(response.headers.get('content-type')).toBe('image/webp');
      expect(response.headers.get('cache-control')).toContain('private');
      const stored = Buffer.from(await response.arrayBuffer());
      const metadata = await sharp(stored).metadata();
      expect(metadata).toMatchObject({ format: 'webp', width });
      expect(metadata.exif).toBeUndefined();
      expect(stored.includes('A phone')).toBe(false);
    }
    expect(await notes()).toEqual([]);
  });

  it('shows a photo only to whoever has a link that still works', async () => {
    // A link made an hour and a quarter ago: the last one of its quarter ended 15 minutes ago.
    now = new Date(Date.now() - 75 * MINUTE);
    const { large } = await putPhoto(await newRecipe());

    expect((await fetch(large)).status).toBe(403);
    expect((await fetch(large.split('?')[0] ?? '')).status).toBe(403);
    expect((await fetch(large.replace('/large.', '/small.'))).status).toBe(403);
  });

  it('gives the same link for a quarter of an hour, so that the browser keeps the photo', async () => {
    const quarter = Math.floor(Date.now() / (15 * MINUTE)) * 15 * MINUTE;
    now = new Date(quarter + 1000);
    const id = await newRecipe();
    const { large } = await putPhoto(id);
    const linkNow = async () =>
      recipeResponseSchema.parse((await call('GET', `/recipes/${id}`)).json()).photo?.large;

    now = new Date(quarter + 14 * MINUTE);
    expect(await linkNow()).toBe(large);
    now = new Date(quarter + 15 * MINUTE);
    expect(await linkNow()).not.toBe(large);
  });

  it('puts the small copy in the list', async () => {
    const id = await newRecipe();
    const { small } = await putPhoto(id);

    const { recipes } = recipeListResponseSchema.parse((await call('GET', '/recipes')).json());

    expect(recipes[0]?.photo).toBe(small);
  });

  it('keeps the photo when the recipe is saved again', async () => {
    const id = await newRecipe();
    const { large } = await putPhoto(id);

    const response = await call('PUT', `/recipes/${id}`, { ...RECIPE, title: 'Otro título' });

    expect(recipeResponseSchema.parse(response.json()).photo?.large).toBe(large);
  });

  it('leaves no file behind when a photo is replaced, taken out or deleted with its recipe', async () => {
    const id = await newRecipe();
    await putPhoto(id);
    await putPhoto(id);
    expect(await started().photos.files()).toHaveLength(2);

    expect((await call('DELETE', `/recipes/${id}/photo`)).statusCode).toBe(204);
    expect(await started().photos.files()).toEqual([]);

    await putPhoto(id);
    expect((await call('DELETE', `/recipes/${id}`)).statusCode).toBe(204);
    expect(await started().photos.files()).toEqual([]);
    expect(await notes()).toEqual([]);
  });

  it('notes the photos of an account in the same transaction that deletes it', async () => {
    const { db } = started();
    await insertAccount(db, { id: 'eva-uid', alias: 'eva' });
    const { id } = await db
      .insertInto('recipes')
      .values({ account_id: 'eva-uid', title: 'De Eva', photo_key: crypto.randomUUID() })
      .returning('id')
      .executeTakeFirstOrThrow();
    const { photo_key: key } = await db
      .selectFrom('recipes')
      .select('photo_key')
      .where('id', '=', id)
      .executeTakeFirstOrThrow();

    // Identity Platform fails after the row is deleted: everything comes back, also the photo.
    await expect(
      db.transaction().execute(async (trx) => {
        await trx.deleteFrom('accounts').where('id', '=', 'eva-uid').execute();
        throw new Error('rolled back');
      }),
    ).rejects.toThrow('rolled back');
    expect(await notes()).toEqual([]);

    await db.deleteFrom('accounts').where('id', '=', 'eva-uid').execute();
    expect((await notes()).map((note) => note.key)).toEqual([key]);
  });

  it('deletes every file of an account, however many it had', async () => {
    const { db, app: api, photos: container } = started();
    await insertAccount(db, { id: 'noa-uid', alias: 'noa' });
    const keys = Array.from({ length: 12 }, () => crypto.randomUUID());
    for (const key of keys) {
      await real.put(`${key}/large.webp`, photo);
      await real.put(`${key}/small.webp`, photo);
    }
    await db
      .insertInto('recipes')
      .values(keys.map((key) => ({ account_id: 'noa-uid', title: 'De Noa', photo_key: key })))
      .execute();
    expect(await container.files()).toHaveLength(24);

    await db.deleteFrom('accounts').where('id', '=', 'noa-uid').execute();
    // As `DELETE /me` does after its commit.
    await api.get<AccountPhotos>(ACCOUNT_PHOTOS).deleteLeftFiles();

    expect(await container.files()).toEqual([]);
    expect(await notes()).toEqual([]);
  });

  it('deletes later what the storage could not delete then', async () => {
    const id = await newRecipe();
    await putPhoto(id);
    broken = true;

    expect((await call('DELETE', `/recipes/${id}`)).statusCode).toBe(204);

    expect(await started().photos.files()).toHaveLength(2);
    expect(await notes()).toHaveLength(1);
    broken = false;
    // The next change of anyone empties the bin.
    await call('DELETE', `/recipes/${await newRecipe('bea')}`, undefined, 'bea');
    expect(await started().photos.files()).toEqual([]);
    expect(await notes()).toEqual([]);
  });

  it('keeps the photo that a recipe had when the storage fails, and notes the new one', async () => {
    const id = await newRecipe();
    const { large } = await putPhoto(id);
    broken = true;

    const response = await call('PUT', `/recipes/${id}/photo`, photo);

    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ statusCode: 503, code: 'PHOTO_STORAGE_UNAVAILABLE' });
    const recipe = recipeResponseSchema.parse((await call('GET', `/recipes/${id}`)).json());
    expect(recipe.photo?.large).toBe(large);
    const { rows } = await sql<{ arriving: boolean }>`
      select delete_after > now() + interval '59 minutes' as arriving from discarded_photos
    `.execute(started().db);
    expect(rows).toEqual([{ arriving: true }]);
  });

  // Deleting an account can end while one of its photos still arrives: its files cannot stay.
  it('leaves no file of a recipe that was deleted while its photo arrived', async () => {
    const id = await newRecipe();
    const put = real.put.bind(real);
    const spy = vi.spyOn(real, 'put').mockImplementation(async (name, content) => {
      await started().db.deleteFrom('recipes').where('id', '=', id).execute();
      await put(name, content);
    });

    const response = await call('PUT', `/recipes/${id}/photo`, photo);

    expect(spy).toHaveBeenCalledTimes(2);
    spy.mockRestore();
    expect(response.statusCode).toBe(404);
    expect(await started().photos.files()).toEqual([]);
    expect(await notes()).toEqual([]);
  });

  it('never gives a recipe a photo whose files may be gone', async () => {
    const id = await newRecipe();
    const repository = new KyselyRecipeRepository(started().db);

    // Nobody noted it, as if its hour had passed and the bin had been emptied.
    await expect(repository.setPhoto(ANA, id, crypto.randomUUID())).rejects.toThrow(
      new CodedError(CODES.PHOTO_STORAGE_UNAVAILABLE),
    );
    expect((await repository.find(ANA, id))?.photoKey).toBeNull();
  });

  it('leaves one photo when two arrive at once for the same recipe', async () => {
    const id = await newRecipe();

    await Promise.all([putPhoto(id), putPhoto(id)]);

    const recipe = recipeResponseSchema.parse((await call('GET', `/recipes/${id}`)).json());
    expect((await fetch(recipe.photo?.large ?? '')).status).toBe(200);
    expect(await started().photos.files()).toHaveLength(2);
  });

  it('fails with its code, and nothing else, when the storage refuses or does not answer', async () => {
    const { settings } = started().photos;
    const traces: string[] = [];
    const trace = (text: string) => traces.push(text);
    const refused = new S3ObjectStorage({ ...settings, secretKey: 'another-secret' }, clock, trace);
    const nobody = new S3ObjectStorage(
      { ...settings, endpoint: 'http://127.0.0.1:9' },
      clock,
      trace,
    );

    for (const wrong of [refused, nobody]) {
      const error = await wrong.put('a/large.webp', photo).catch((reason: unknown) => reason);
      expect(error).toEqual(new CodedError(CODES.PHOTO_STORAGE_UNAVAILABLE));
      expect((error as Error).cause).toBeUndefined();
    }
    // A wrong key and a storage that is down need different repairs, so the logs tell them apart,
    // with neither the name of the file nor the key.
    expect(traces).toEqual([
      'The photo storage answered 403 to a PUT.',
      'The photo storage did not answer a PUT.',
    ]);
  });
});
