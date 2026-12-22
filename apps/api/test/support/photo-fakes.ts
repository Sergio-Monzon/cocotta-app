import type { DiscardedPhotos } from '../../src/recipes/application/ports/discarded-photos.js';
import type { ObjectStorage } from '../../src/recipes/application/ports/object-storage.js';
import type { PhotoUploads } from '../../src/recipes/application/ports/photo-uploads.js';

const A_DAY = 86_400;
import type { PhotoStorageSettings } from '../../src/recipes/adapters/storage/photo-storage-settings.js';
import { CodedError } from '../../src/shared/errors/coded-error.js';
import { CODES } from '../../src/shared/errors/codes.js';

/** For the tests that start the whole API and never touch a photo: nothing listens there. */
export const NO_PHOTO_STORAGE: PhotoStorageSettings = {
  endpoint: 'http://127.0.0.1:9',
  publicEndpoint: 'http://127.0.0.1:9',
  bucket: 'no-photos',
  region: 'auto',
  accessKeyId: 'test',
  secretKey: 'test',
};

/** A storage in memory, which can stop answering. */
export function fakeObjectStorage() {
  const files = new Map<string, Buffer>();
  const state = { down: false };
  const unlessDown = (work: () => void): Promise<void> => {
    if (state.down) return Promise.reject(new CodedError(CODES.PHOTO_STORAGE_UNAVAILABLE));
    work();
    return Promise.resolve();
  };
  const storage: ObjectStorage = {
    put: (name, content) => unlessDown(() => files.set(name, content)),
    delete: (name) => unlessDown(() => files.delete(name)),
    signedUrl: (name) => Promise.resolve(`https://storage.example/${name}?signed`),
  };
  return { storage, files, state };
}

/** The notes of the table, without its trigger: what a recipe discards comes with `discard`. */
export function fakeDiscardedPhotos() {
  const notes = new Map<string, 'arriving' | 'due'>();
  const discarded: DiscardedPhotos = {
    expect: (key) => Promise.resolve(void notes.set(key, 'arriving')),
    discard: (key) => Promise.resolve(void notes.set(key, 'due')),
    due: (limit) =>
      Promise.resolve(
        [...notes].flatMap(([key, state]) => (state === 'due' ? [key] : [])).slice(0, limit),
      ),
    forget: (key) => Promise.resolve(void notes.delete(key)),
  };
  return { discarded, notes, discard: (key: string) => notes.set(key, 'due') };
}

/**
 * The uploads of each account: for each, how many seconds it still counts. One just noted counts a
 * whole day.
 */
export function fakePhotoUploads() {
  const counts = new Map<string, number[]>();
  const uploads: PhotoUploads = {
    inLastDay: (accountId) => Promise.resolve([...(counts.get(accountId) ?? [])]),
    record: (accountId) =>
      Promise.resolve(void counts.set(accountId, [...(counts.get(accountId) ?? []), A_DAY])),
  };
  return { uploads, counts };
}
