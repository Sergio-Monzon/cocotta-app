import { parseInvitationCode } from '@cocotta/domain';
import type { Kysely } from 'kysely';

import { sha256InvitationCodeHash } from '../../../src/accounts/adapters/crypto/node-crypto.js';
import type { Database } from '../../../src/shared/database/database.js';

// Invitations as the script of T9 will write them: the SHA-256 of the canonical code, and its
// instants. Only test codes: 24 symbols of the alphabet, plainly made up, never a random one.

const HOUR = 60 * 60 * 1000;

let given = 0;

/** A code that no other test of the run has, such as `TEST00000000000000000007`. */
export function newInvitationCode(): string {
  given += 1;
  return `TEST${String(given).padStart(20, '0')}`;
}

function hashOf(code: string): Buffer {
  const parsed = parseInvitationCode(code);
  if (!parsed.ok) throw new Error('A test invitation needs a code with its form.');
  return Buffer.from(sha256InvitationCodeHash.of(parsed.code));
}

export interface InvitationRow {
  createdAt: Date;
  expiresAt: Date;
  usedAt: Date | null;
  takenEmailAttempts: number;
}

/**
 * Inserts the invitation of `code`, by default created an hour ago and valid for another hour. The
 * changes have to keep to the checks of the table: 14 days at most, used within its time, and never
 * used with 3 attempts.
 */
export async function insertInvitation(
  db: Kysely<Database>,
  code: string,
  changes: Partial<InvitationRow> = {},
): Promise<void> {
  const now = Date.now();
  const { createdAt, expiresAt, usedAt, takenEmailAttempts }: InvitationRow = {
    createdAt: new Date(now - HOUR),
    expiresAt: new Date(now + HOUR),
    usedAt: null,
    takenEmailAttempts: 0,
    ...changes,
  };
  await db
    .insertInto('invitations')
    .values({
      code_hash: hashOf(code),
      created_at: createdAt,
      expires_at: expiresAt,
      used_at: usedAt,
      taken_email_attempts: takenEmailAttempts,
    })
    .execute();
}

/** The invitation of `code`, as the table has it now. */
export async function invitationOf(db: Kysely<Database>, code: string): Promise<InvitationRow> {
  const row = await db
    .selectFrom('invitations')
    .select(['created_at', 'expires_at', 'used_at', 'taken_email_attempts'])
    .where('code_hash', '=', hashOf(code))
    .executeTakeFirstOrThrow();
  return {
    createdAt: row.created_at,
    expiresAt: row.expires_at,
    usedAt: row.used_at,
    takenEmailAttempts: row.taken_email_attempts,
  };
}
