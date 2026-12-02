import type { Kysely } from 'kysely';

import type { Database } from '../../../shared/database/database.js';
import type { InvitationStore, NewInvitation } from '../../application/ports/invitation-store.js';

/** The port of the invitation script on the table `invitations` of Postgres (T9). */
export class KyselyInvitationStore implements InvitationStore {
  constructor(private readonly db: Kysely<Database>) {}

  async insert({ codeHash, createdAt, expiresAt }: NewInvitation): Promise<void> {
    // No `ON CONFLICT`: two codes of 120 random bits never meet, and if they did, the primary key
    // would refuse the second one rather than hand out a code that someone else already holds.
    await this.db
      .insertInto('invitations')
      .values({ code_hash: Buffer.from(codeHash), created_at: createdAt, expires_at: expiresAt })
      .execute();
  }
}
