import { describe, expect, it, vi } from 'vitest';

import type { ImageProcessor } from '../../../src/recipes/application/ports/image-processor.js';
import { CreateRecipe } from '../../../src/recipes/application/use-cases/create-recipe.js';
import { DeleteRecipe } from '../../../src/recipes/application/use-cases/delete-recipe.js';
import { EmptyPhotoBin } from '../../../src/recipes/application/use-cases/empty-photo-bin.js';
import { GetMyRecipe } from '../../../src/recipes/application/use-cases/get-my-recipe.js';
import { RecipeViews } from '../../../src/recipes/application/use-cases/recipe-view.js';
import { RemoveRecipePhoto } from '../../../src/recipes/application/use-cases/remove-recipe-photo.js';
import { ReceivePhoto } from '../../../src/recipes/application/use-cases/receive-photo.js';
import { SetRecipePhoto } from '../../../src/recipes/application/use-cases/set-recipe-photo.js';
import type { SignedInAccount } from '../../../src/shared/auth/signed-in-account.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import { RetryLaterError } from '../../../src/shared/errors/retry-later-error.js';
import {
  fakeDiscardedPhotos,
  fakeObjectStorage,
  fakePhotoUploads,
} from '../../support/photo-fakes.js';
import { fakeRecipeRepository } from '../../support/recipe-fakes.js';

const signedIn = (id: string): SignedInAccount => ({
  id,
  emailVerified: true,
  signedInAt: new Date('2026-12-18T08:00:00Z'),
});
const ANA = signedIn('ana');
const BEA = signedIn('bea');
const MB = 1024 * 1024;

/** An upload that says whether anyone has read it. */
function upload(...chunks: (string | number)[]) {
  const state = { read: 0 };
  async function* bytes() {
    for (const chunk of chunks) {
      state.read += 1;
      yield await Promise.resolve(
        typeof chunk === 'number' ? new Uint8Array(chunk) : Buffer.from(chunk),
      );
    }
  }
  return { state, [Symbol.asyncIterator]: bytes };
}

/** An upload that does not arrive until `finish`. */
function slowUpload() {
  let finish = () => {};
  const waiting = new Promise<void>((resolve) => (finish = resolve));
  const slow = {
    async *[Symbol.asyncIterator]() {
      await waiting;
      yield Buffer.from('slow');
    },
  };
  return {
    slow,
    finish: () => {
      finish();
    },
  };
}

async function setUp() {
  const bin = fakeDiscardedPhotos();
  const { repository } = fakeRecipeRepository({
    onDiscard: bin.discard,
    onKeep: (key) => bin.notes.delete(key),
  });
  const { storage, files, state } = fakeObjectStorage();
  const images = {
    copiesOf: vi.fn<ImageProcessor['copiesOf']>((image) =>
      Promise.resolve({
        large: Buffer.from(`large ${image.toString()}`),
        small: Buffer.from(`small ${image.toString()}`),
      }),
    ),
  };
  const onFailure = vi.fn();
  const views = new RecipeViews(storage);
  const emptyBin = new EmptyPhotoBin(bin.discarded, storage, onFailure);
  let keys = 0;
  const recipe = {
    title: 'Croquetas',
    ingredients: [{ name: 'leche', quantity: null, unit: null, note: '', addedAllergens: [] }],
    steps: [],
    servings: null,
    activeMinutes: null,
    totalMinutes: null,
    difficulty: null,
    photoAlt: '',
  };
  const recipeOf = async (account: SignedInAccount) =>
    (await new CreateRecipe(repository, views).execute(account, recipe)).id;
  const { uploads, counts } = fakePhotoUploads();
  const id = await recipeOf(ANA);
  return {
    id,
    recipeOf,
    files,
    state,
    images,
    onFailure,
    notes: bin.notes,
    storage,
    emptyBin,
    set: new SetRecipePhoto(
      repository,
      new ReceivePhoto(
        bin.discarded,
        images,
        storage,
        emptyBin,
        () => {
          keys += 1;
          return `key-${String(keys)}`;
        },
        uploads,
      ),
      views,
    ),
    uploads,
    uploadsOf: (account: SignedInAccount) => counts.get(account.id)?.length ?? 0,
    fillUploads: (account: SignedInAccount, left: number[]) => counts.set(account.id, left),
    removePhoto: new RemoveRecipePhoto(repository, emptyBin),
    remove: new DeleteRecipe(repository, emptyBin),
    photoOf: async () => (await new GetMyRecipe(repository, views).execute(ANA, id)).photo,
  };
}

describe('the photo of a recipe (D-PHOTOS, ADR-0016)', () => {
  it('keeps two copies and never the original, and answers a link to each', async () => {
    const { set, id, files, notes } = await setUp();

    const recipe = await set.execute(ANA, id, upload('cro', 'quetas'));

    expect([...files].map(([name, content]) => [name, content.toString()])).toEqual([
      ['key-1/large.webp', 'large croquetas'],
      ['key-1/small.webp', 'small croquetas'],
    ]);
    expect(recipe.photo).toEqual({
      large: 'https://storage.example/key-1/large.webp?signed',
      small: 'https://storage.example/key-1/small.webp?signed',
    });
    expect(notes.size).toBe(0);
  });

  it('deletes the files of the photo that it replaces', async () => {
    const { set, id, files, notes } = await setUp();
    await set.execute(ANA, id, upload('one'));

    await set.execute(ANA, id, upload('two'));

    expect([...files.keys()]).toEqual(['key-2/large.webp', 'key-2/small.webp']);
    expect(notes.size).toBe(0);
  });

  it('deletes the files with the photo, and with the recipe', async () => {
    const first = await setUp();
    await first.set.execute(ANA, first.id, upload('one'));
    await first.removePhoto.execute(ANA, first.id);
    expect(await first.photoOf()).toBeNull();
    expect(first.files.size).toBe(0);
    await first.removePhoto.execute(ANA, first.id);

    const second = await setUp();
    await second.set.execute(ANA, second.id, upload('one'));
    await second.remove.execute(ANA, second.id);
    expect(second.files.size).toBe(0);
  });

  it('reads nothing of an upload for a recipe of someone else', async () => {
    const { set, removePhoto, id, files } = await setUp();
    const photo = upload('croquetas');

    await expect(set.execute(BEA, id, photo)).rejects.toThrow(
      new CodedError(CODES.RECIPE_NOT_FOUND),
    );
    await expect(removePhoto.execute(BEA, id)).rejects.toThrow(
      new CodedError(CODES.RECIPE_NOT_FOUND),
    );
    expect(photo.state.read).toBe(0);
    expect(files.size).toBe(0);
  });

  it('takes 10 MB, and stops reading as soon as there is more', async () => {
    const { set, id, images } = await setUp();

    await set.execute(ANA, id, upload(5 * MB, 5 * MB));
    expect(images.copiesOf).toHaveBeenCalledTimes(1);

    const tooBig = upload(5 * MB, 5 * MB, 1, 5 * MB);
    await expect(set.execute(ANA, id, tooBig)).rejects.toThrow(
      new CodedError(CODES.PHOTO_TOO_LARGE),
    );
    expect(tooBig.state.read).toBe(3);
    expect(images.copiesOf).toHaveBeenCalledTimes(1);
  });

  it('keeps the photo that it had when the new one cannot be stored', async () => {
    const { set, id, state, photoOf, notes, files } = await setUp();
    await set.execute(ANA, id, upload('one'));
    const before = await photoOf();
    state.down = true;

    await expect(set.execute(ANA, id, upload('two'))).rejects.toThrow(
      new CodedError(CODES.PHOTO_STORAGE_UNAVAILABLE),
    );

    expect(await photoOf()).toEqual(before);
    expect(files.size).toBe(2);
    // Noted before anything was stored, so whatever arrived will go.
    expect([...notes]).toEqual([['key-2', 'arriving']]);
  });

  it('answers that the recipe is gone when it is deleted while its photo arrives', async () => {
    const { set, remove, id, notes, files } = await setUp();
    async function* deletedMeanwhile() {
      yield Buffer.from('cro');
      await remove.execute(ANA, id);
      yield Buffer.from('quetas');
    }

    await expect(set.execute(ANA, id, deletedMeanwhile())).rejects.toThrow(
      new CodedError(CODES.RECIPE_NOT_FOUND),
    );
    // Nobody will ever use the files. They go at once, because deleting the account also ends here,
    // and its own cleaning was over before they arrived.
    expect(files.size).toBe(0);
    expect(notes.size).toBe(0);
  });

  it('keeps the note of a photo that the storage could not delete, and tries again', async () => {
    const { set, removePhoto, id, state, files, notes, onFailure, emptyBin } = await setUp();
    await set.execute(ANA, id, upload('one'));
    state.down = true;

    // What the person asked for is done, so it does not fail.
    await removePhoto.execute(ANA, id);

    expect(onFailure).toHaveBeenCalledOnce();
    expect([...notes]).toEqual([['key-1', 'due']]);
    state.down = false;
    await emptyBin.execute();
    expect(files.size).toBe(0);
    expect(notes.size).toBe(0);
  });

  it('empties the whole bin when it is asked to, and ten photos if not', async () => {
    const { notes, files, emptyBin } = await setUp();
    for (let n = 0; n < 25; n += 1) {
      notes.set(`old-${String(n)}`, 'due');
      files.set(`old-${String(n)}/large.webp`, Buffer.alloc(0));
    }

    await emptyBin.execute();
    expect(notes.size).toBe(15);

    await emptyBin.execute({ whole: true });
    expect(notes.size).toBe(0);
    expect(files.size).toBe(0);
  });

  it('deletes the rest of the bin when one photo fails, and does not go round for ever', async () => {
    const { notes, storage, emptyBin, onFailure } = await setUp();
    for (let n = 0; n < 12; n += 1) notes.set(`old-${String(n)}`, 'due');
    const works = storage.delete.bind(storage);
    storage.delete = (name) =>
      name.startsWith('old-3/')
        ? Promise.reject(new CodedError(CODES.PHOTO_STORAGE_UNAVAILABLE))
        : works(name);

    await emptyBin.execute({ whole: true });

    expect([...notes.keys()]).toContain('old-3');
    expect(notes.size).toBeLessThanOrEqual(3);
    expect(onFailure).toHaveBeenCalledOnce();
  });

  it('receives eight photos at once, and answers the ninth that it is busy', async () => {
    const { set, id, recipeOf } = await setUp();
    const { slow, finish } = slowUpload();
    const others = ['b', 'c', 'd', 'e'].map(signedIn);
    const eight = await Promise.all(
      others.map(async (account) => ({ account, theirs: await recipeOf(account) })),
    ).then((all) =>
      [...all, ...all].map(({ account, theirs }) => set.execute(account, theirs, slow)),
    );
    await new Promise((resolve) => setImmediate(resolve));

    const ninth = upload('ninth');
    await expect(set.execute(ANA, id, ninth)).rejects.toThrow(new CodedError(CODES.PHOTO_BUSY));
    expect(ninth.state.read).toBe(0);

    finish();
    await Promise.all(eight);
    await expect(set.execute(ANA, id, upload('later'))).resolves.toBeDefined();
  });

  // The session of the README account is public: whoever uses it cannot take every place.
  it('receives two photos at once from the same account, and leaves the places of the others', async () => {
    const { set, id, recipeOf } = await setUp();
    const ofBea = await recipeOf(BEA);
    const { slow, finish } = slowUpload();
    const two = [set.execute(ANA, id, slow), set.execute(ANA, id, slow)];
    await new Promise((resolve) => setImmediate(resolve));

    const third = upload('third');
    await expect(set.execute(ANA, id, third)).rejects.toThrow(new CodedError(CODES.PHOTO_BUSY));
    expect(third.state.read).toBe(0);
    await expect(set.execute(BEA, ofBea, upload('hers'))).resolves.toBeDefined();

    finish();
    await Promise.all(two);
    await expect(set.execute(ANA, id, upload('later'))).resolves.toBeDefined();
  });
});

// R2 has no spending cap, and the account of the README is public (D-RATELIMIT).
describe('how many photos an account stores in a day', () => {
  it('counts each one stored, and refuses the 101st before reading it, saying when one frees', async () => {
    const { set, id, files, uploadsOf, fillUploads } = await setUp();
    await set.execute(ANA, id, upload('one'));
    expect(uploadsOf(ANA)).toBe(1);

    // The oldest leaves first: in 90.2 seconds, which `Retry-After` writes as 91.
    fillUploads(ANA, [90.2, ...Array.from({ length: 99 }, () => 3_600)]);
    const unread = upload('two');
    const refused = set.execute(ANA, id, unread);
    await expect(refused).rejects.toBeInstanceOf(RetryLaterError);
    await expect(refused).rejects.toMatchObject({ code: CODES.PHOTOS_DAILY_FULL, seconds: 91 });
    expect(unread.state.read).toBe(0);
    expect([...files.keys()]).toEqual(['key-1/large.webp', 'key-1/small.webp']);
    expect(uploadsOf(ANA)).toBe(100);
  });

  it('counts nothing for a photo that cannot be opened', async () => {
    const { set, id, images, uploadsOf } = await setUp();
    images.copiesOf.mockRejectedValueOnce(new CodedError(CODES.PHOTO_UNREADABLE));
    await expect(set.execute(ANA, id, upload('one'))).rejects.toEqual(
      new CodedError(CODES.PHOTO_UNREADABLE),
    );
    expect(uploadsOf(ANA)).toBe(0);
  });

  // Noted before anything is stored, so that a failure to note it never follows a stored photo.
  it('counts a photo that was opened and then could not be stored', async () => {
    const { set, id, state, uploadsOf } = await setUp();
    state.down = true;
    await expect(set.execute(ANA, id, upload('one'))).rejects.toBeDefined();
    expect(uploadsOf(ANA)).toBe(1);
  });

  it('stores nothing when the count cannot be noted', async () => {
    const { set, id, files, uploads } = await setUp();
    vi.spyOn(uploads, 'record').mockRejectedValueOnce(new Error('down'));
    await expect(set.execute(ANA, id, upload('one'))).rejects.toThrow('down');
    expect(files.size).toBe(0);
  });
});
