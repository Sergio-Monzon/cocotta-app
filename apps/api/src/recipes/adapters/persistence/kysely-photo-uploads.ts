import { sql, type Kysely } from 'kysely';

import type { Database } from '../../../shared/database/database.js';
import type { PhotoUploads } from '../../application/ports/photo-uploads.js';

const A_DAY_AGO = sql<Date>`now() - interval '1 day'`;

/** The port on the table `photo_uploads` (ADR-0017). */
export class KyselyPhotoUploads implements PhotoUploads {
  constructor(private readonly db: Kysely<Database>) {}

  async inLastDay(accountId: string): Promise<number> {
    const { count } = await this.db
      .selectFrom('photo_uploads')
      .select((eb) => eb.fn.countAll<string>().as('count'))
      .where('account_id', '=', accountId)
      .where('uploaded_at', '>', A_DAY_AGO)
      .executeTakeFirstOrThrow();
    return Number(count);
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
