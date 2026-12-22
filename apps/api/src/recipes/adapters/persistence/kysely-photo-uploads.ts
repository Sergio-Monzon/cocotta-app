import { sql, type Kysely } from 'kysely';

import type { Database } from '../../../shared/database/database.js';
import type { PhotoUploads } from '../../application/ports/photo-uploads.js';

const A_DAY_AGO = sql<Date>`now() - interval '1 day'`;

/** The port on the table `photo_uploads` (ADR-0017). */
export class KyselyPhotoUploads implements PhotoUploads {
  constructor(private readonly db: Kysely<Database>) {}

  async inLastDay(accountId: string): Promise<readonly number[]> {
    // Counted by the clock of the database, which also wrote `uploaded_at`.
    const rows = await this.db
      .selectFrom('photo_uploads')
      .select(sql<string>`extract(epoch from uploaded_at + interval '1 day' - now())`.as('left'))
      .where('account_id', '=', accountId)
      .where('uploaded_at', '>', A_DAY_AGO)
      .orderBy('uploaded_at')
      .execute();
    return rows.map(({ left }) => Number(left));
  }

  async record(accountId: string): Promise<void> {
    await this.db.transaction().execute(async (trx) => {
      await trx
        .deleteFrom('photo_uploads')
        .where('account_id', '=', accountId)
        .where('uploaded_at', '<=', A_DAY_AGO)
        .execute();
      await trx.insertInto('photo_uploads').values({ account_id: accountId }).execute();
    });
  }
}
