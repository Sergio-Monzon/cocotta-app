import type { Transaction } from 'kysely';

import { CodedError } from '../errors/coded-error.js';
import { CODES } from '../errors/codes.js';
import type { Database } from './database.js';

/**
 * Takes the note that `DiscardedPhotos.expect` left, now that a row uses the photo, in the transaction
 * that gives it. If the note is gone, the files are gone too: the upload took more than its hour, and the
 * row stays as it was.
 */
export async function keepPhoto(trx: Transaction<Database>, photoKey: string): Promise<void> {
  const note = await trx
    .deleteFrom('discarded_photos')
    .where('key', '=', photoKey)
    .returning('key')
    .executeTakeFirst();
  if (note === undefined) throw new CodedError(CODES.PHOTO_STORAGE_UNAVAILABLE);
}
