import { meResponseSchema } from '@cocotta/contracts';
import { FastifyAdapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import type { StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Kysely } from 'kysely';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';

import { KyselyAccountSettingsStore } from '../../../src/accounts/adapters/persistence/kysely-account-settings-store.js';
import {
  ACCOUNT_PHOTOS,
  type AccountPhotos,
} from '../../../src/accounts/application/ports/account-photos.js';
import { KyselyDiscardedPhotos } from '../../../src/recipes/adapters/persistence/kysely-discarded-photos.js';
import { S3ObjectStorage } from '../../../src/recipes/adapters/storage/s3-object-storage.js';
import { systemClock } from '../../../src/shared/clock/clock.js';
import type { Database } from '../../../src/shared/database/database.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import { fakeAccounts, fakeIdentity, identityOf } from '../../support/fakes.js';
import { testingAppModule } from '../../support/testing-app.js';
import { insertAccount } from '../support/accounts.js';
import { startPhotoStorage, type PhotoStorageContainer } from '../support/photo-storage.js';
import { createMigratedDatabase, startPostgres } from '../support/postgres.js';

// The photo of a person from the request to the file (D-AVATAR, ADR-0016): a real Postgres, with the
// trigger that discards it, and the storage of Compose. Only who sends each request is a stand-in.

const ANA = 'ana-uid';
const BEA = 'bea-uid';

describe('the photo of a person, on Postgres and the storage of Compose', () => {
  let postgres: StartedPostgreSqlContainer | undefined;
  let photos: PhotoStorageContainer | undefined;
  let database: Kysely<Database> | undefined;
  let app: NestFastifyApplication | undefined;
  let storage: S3ObjectStorage;
  let picture: Buffer;

  function started() {
    if (database === undefined || app === undefined || photos === undefined) {
      throw new Error('beforeAll did not finish.');
    }
    return { db: database, app, photos };
  }

  beforeAll(async () => {
    [postgres, photos] = await Promise.all([startPostgres(), startPhotoStorage()]);
    storage = new S3ObjectStorage(photos.settings, systemClock, () => undefined);
    database = await createMigratedDatabase(postgres, 'my_photo');
    const moduleRef = await testingAppModule({
      identity: fakeIdentity({ ana: identityOf(ANA, true), bea: identityOf(BEA, true) }),
      accounts: fakeAccounts([ANA, BEA]),
      accountSettings: new KyselyAccountSettingsStore(database),
      discarded: new KyselyDiscardedPhotos(database),
      storage,
    }).compile();
    app = moduleRef.createNestApplication<NestFastifyApplication>(new FastifyAdapter(), {
      logger: false,
    });
    await app.init();
    await app.getHttpAdapter().getInstance().ready();
    picture = await sharp({ create: { width: 900, height: 600, channels: 3, background: 'red' } })
      .withExifMerge({ IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '40/1 25/1 0/1' } })
      .jpeg()
      .toBuffer();
  });

  afterAll(async () => {
    await app?.close();
    await database?.destroy();
    await Promise.all([postgres?.stop(), photos?.container.stop()]);
  });

  beforeEach(async () => {
    const { db, app: api } = started();
    await db.deleteFrom('accounts').execute();
    await api.get<AccountPhotos>(ACCOUNT_PHOTOS).deleteLeftFiles();
    await db.deleteFrom('discarded_photos').execute();
    await sql`truncate alias_keys cascade`.execute(db);
    await insertAccount(db, { id: ANA, alias: 'ana' });
    await insertAccount(db, { id: BEA, alias: 'bea' });
  });

  const send = (method: 'GET' | 'PATCH' | 'PUT', url: string, payload?: object, token = 'ana') =>
    started().app.inject({
      method,
      url,
      headers: {
        authorization: `Bearer ${token}`,
        ...(Buffer.isBuffer(payload) ? { 'content-type': 'application/octet-stream' } : {}),
      },
      ...(payload === undefined ? {} : { payload }),
    });
  async function putPhoto(token = 'ana'): Promise<string> {
    const response = await send('PUT', '/me/photo', picture, token);
    expect(response.statusCode).toBe(200);
    const { avatar } = meResponseSchema.parse(response.json());
    if (avatar.kind !== 'photo') throw new Error('The account has no photo.');
    return avatar.photo;
  }
  const avatarOf = async (token: string) =>
    meResponseSchema.parse((await send('GET', '/me', undefined, token)).json()).avatar;
  const notes = () => started().db.selectFrom('discarded_photos').selectAll().execute();

  it('stores one copy with no metadata, for the account of the session and no other', async () => {
    const link = await putPhoto();

    const stored = await fetch(link);
    expect(stored.status).toBe(200);
    const metadata = await sharp(Buffer.from(await stored.arrayBuffer())).metadata();
    expect(metadata).toMatchObject({ format: 'webp', width: 480 });
    expect(metadata.exif).toBeUndefined();
    expect(await started().photos.files()).toHaveLength(1);
    expect(await avatarOf('ana')).toMatchObject({ kind: 'photo' });
    expect(await avatarOf('bea')).toEqual({ kind: 'initial' });
  });

  it('leaves no file behind when another photo or a drawing takes its place', async () => {
    const first = await putPhoto();
    const second = await putPhoto();
    expect(await started().photos.files()).toHaveLength(1);
    expect((await fetch(first)).status).toBe(404);
    expect((await fetch(second)).status).toBe(200);

    const avatar = { kind: 'drawing', drawing: 'broccoli' };
    expect((await send('PATCH', '/me', { avatar })).statusCode).toBe(200);
    expect(await avatarOf('ana')).toEqual(avatar);
    expect(await started().photos.files()).toEqual([]);

    // And from a drawing to a photo: only one of the two stays.
    await putPhoto();
    expect(await avatarOf('ana')).toMatchObject({ kind: 'photo' });
    expect(await notes()).toEqual([]);
  });

  it('leaves the photo as it was when another setting changes', async () => {
    await putPhoto();

    await send('PATCH', '/me', { onboardingAnswer: 'gusto' });

    expect(await avatarOf('ana')).toMatchObject({ kind: 'photo' });
    expect(await started().photos.files()).toHaveLength(1);
  });

  it('goes with the account', async () => {
    await putPhoto();
    const { db, app: api, photos: container } = started();

    await db.deleteFrom('accounts').where('id', '=', ANA).execute();
    expect(await notes()).toHaveLength(1);
    // As `DELETE /me` does after its commit.
    await api.get<AccountPhotos>(ACCOUNT_PHOTOS).deleteLeftFiles();

    expect(await container.files()).toEqual([]);
  });

  // Deleting an account can end while its photo still arrives: the file cannot stay.
  it('leaves no file of an account that was deleted while its photo arrived', async () => {
    const put = storage.put.bind(storage);
    const spy = vi.spyOn(storage, 'put').mockImplementation(async (name, content) => {
      await started().db.deleteFrom('accounts').where('id', '=', ANA).execute();
      await put(name, content);
    });

    const response = await send('PUT', '/me/photo', picture);

    spy.mockRestore();
    expect(response.statusCode).toBe(401);
    expect(response.json()).toEqual({ statusCode: 401, code: 'ACCOUNT_NOT_FOUND' });
    expect(await started().photos.files()).toEqual([]);
    expect(await notes()).toEqual([]);
  });

  it('never gives an account a photo whose file may be gone', async () => {
    const store = new KyselyAccountSettingsStore(started().db);
    const avatar = { kind: 'photo', photoKey: crypto.randomUUID() } as const;

    // Nobody noted it, as if its hour had passed and the bin had been emptied.
    await expect(
      store.inTransaction((transaction) => transaction.update(ANA, { avatar })),
    ).rejects.toThrow(new CodedError(CODES.PHOTO_STORAGE_UNAVAILABLE));
    expect((await store.read(ANA))?.avatar).toEqual({ kind: 'initial' });
  });

  it('leaves one photo when two arrive at once', async () => {
    await Promise.all([putPhoto(), putPhoto()]);

    expect(await started().photos.files()).toHaveLength(1);
    expect(await notes()).toEqual([]);
  });

  it.each([
    ['a drawing that is not one of ours', { avatar_drawing: 'pepper' as 'onion' }],
    ['a drawing and a photo', { avatar_drawing: 'onion' as const, photo_key: crypto.randomUUID() }],
  ])('refuses %s in the table', async (_, row) => {
    await expect(
      started().db.updateTable('accounts').set(row).where('id', '=', ANA).execute(),
    ).rejects.toThrow(/accounts_avatar/);
  });
});
