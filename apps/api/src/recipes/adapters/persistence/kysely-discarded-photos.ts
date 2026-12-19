import { sql, type Kysely } from 'kysely';

import type { Database } from '../../../shared/database/database.js';
import type { DiscardedPhotos } from '../../application/ports/discarded-photos.js';

/** The port on the table `discarded_photos`, with the clock of the database on both sides. */
export class KyselyDiscardedPhotos implements DiscardedPhotos {
  constructor(private readonly db: Kysely<Database>) {}

  async expect(photoKey: string): Promise<void> {
    await this.db
      .insertInto('discarded_photos')
      .values({ key: photoKey, delete_after: sql`now() + interval '1 hour'` })
      .execute();
  }

  async discard(photoKey: string): Promise<void> {
    await this.db
      .updateTable('discarded_photos')
      .set({ delete_after: sql`now()` })
      .where('key', '=', photoKey)
      .execute();
  }

  async due(limit: number): Promise<string[]> {
    const rows = await this.db
      .selectFrom('discarded_photos')
      .select('key')
      .where('delete_after', '<=', sql<Date>`now()`)
      .orderBy('delete_after')
      .limit(limit)
      .execute();
    return rows.map(({ key }) => key);
  }

  async forget(photoKey: string): Promise<void> {
    await this.db.deleteFrom('discarded_photos').where('key', '=', photoKey).execute();
  }
}
