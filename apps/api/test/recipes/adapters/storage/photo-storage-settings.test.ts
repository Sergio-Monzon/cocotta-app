import { inspect } from 'node:util';

import { describe, expect, it } from 'vitest';

import { readPhotoStorageSettings } from '../../../../src/recipes/adapters/storage/photo-storage-settings.js';
import { CodedError } from '../../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../../src/shared/errors/codes.js';

const LOCAL = {
  PHOTO_STORAGE_ENDPOINT: 'http://minio:9000',
  PHOTO_STORAGE_PUBLIC_ENDPOINT: 'http://127.0.0.1:9000',
  PHOTO_STORAGE_BUCKET: 'recipe-photos',
  PHOTO_STORAGE_REGION: 'auto',
  PHOTO_STORAGE_ACCESS_KEY_ID: 'a-key',
  PHOTO_STORAGE_SECRET_KEY: 'a-secret',
};

describe('readPhotoStorageSettings', () => {
  it('reads where the photos are kept, and where the browser finds them', () => {
    expect(readPhotoStorageSettings(LOCAL)).toEqual({
      endpoint: 'http://minio:9000',
      publicEndpoint: 'http://127.0.0.1:9000',
      bucket: 'recipe-photos',
      region: 'auto',
      accessKeyId: 'a-key',
      secretKey: 'a-secret',
    });
  });

  it('takes the same address for both when there is only one, as with R2', () => {
    const settings = readPhotoStorageSettings({
      ...LOCAL,
      PHOTO_STORAGE_ENDPOINT: 'https://account.eu.r2.cloudflarestorage.com',
      PHOTO_STORAGE_PUBLIC_ENDPOINT: undefined,
      K_SERVICE: 'cocotta-api',
    });

    expect(settings.publicEndpoint).toBe('https://account.eu.r2.cloudflarestorage.com');
  });

  it.each([
    ['PHOTO_STORAGE_ENDPOINT', undefined],
    ['PHOTO_STORAGE_ENDPOINT', 'minio:9000'],
    ['PHOTO_STORAGE_ENDPOINT', 'ftp://minio'],
    ['PHOTO_STORAGE_ENDPOINT', 'http://minio:9000/'],
    ['PHOTO_STORAGE_ENDPOINT', 'http://minio:9000/bucket'],
    ['PHOTO_STORAGE_PUBLIC_ENDPOINT', 'nowhere'],
    ['PHOTO_STORAGE_BUCKET', undefined],
    ['PHOTO_STORAGE_BUCKET', 'Recipe Photos'],
    ['PHOTO_STORAGE_REGION', ''],
    ['PHOTO_STORAGE_ACCESS_KEY_ID', ''],
  ])('does not start with a wrong %s, and names it: %s', (name, value) => {
    expect(() => readPhotoStorageSettings({ ...LOCAL, [name]: value })).toThrow(name);
  });

  it.each(['PHOTO_STORAGE_ENDPOINT', 'PHOTO_STORAGE_PUBLIC_ENDPOINT'])(
    'does not start in Cloud Run with a %s that is not https',
    (name) => {
      expect(() =>
        readPhotoStorageSettings({
          ...LOCAL,
          PHOTO_STORAGE_ENDPOINT: 'https://r2.example.com',
          PHOTO_STORAGE_PUBLIC_ENDPOINT: 'https://r2.example.com',
          [name]: 'http://r2.example.com',
          K_SERVICE: 'cocotta-api',
        }),
      ).toThrow(name);
    },
  );

  it.each([undefined, '', ' a-secret', 'a-secret\n'])(
    'does not start with a wrong secret, and never repeats it',
    (secret) => {
      let error: unknown;
      try {
        readPhotoStorageSettings({ ...LOCAL, PHOTO_STORAGE_SECRET_KEY: secret });
      } catch (reason) {
        error = reason;
      }

      expect(error).toEqual(new CodedError(CODES.PHOTO_STORAGE_SECRET_KEY_INVALID));
      expect(inspect(error, { depth: null })).not.toContain('a-secret');
    },
  );
});
