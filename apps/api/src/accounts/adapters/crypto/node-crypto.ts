import { createHash, randomBytes, randomUUID } from 'node:crypto';

import type { AccountIds } from '../../application/ports/account-ids.js';
import type { InvitationCodeHash } from '../../application/ports/invitation-code-hash.js';
import type { PasswordSource } from '../../application/ports/password-source.js';
import type { RandomBytes } from '../../application/ports/random-bytes.js';

/**
 * SHA-256 of the canonical form of the code, as UTF-8 (ADR-0011): the 32 bytes that the table keeps,
 * with no salt, because a code has 120 random bits (D-INVITECODE).
 */
export const sha256InvitationCodeHash: InvitationCodeHash = {
  of: (code) => createHash('sha256').update(code, 'utf8').digest(),
};

/**
 * A random UUID, version 4, for each new account (ADR-0011). 36 characters, within the 128 of
 * `createUser`, and with 122 random bits no two accounts get the same one.
 */
export const randomAccountIds: AccountIds = {
  next: () => randomUUID(),
};

/** The secure source of Node, the one that `randomUUID` also uses (T9). */
export const nodeRandomBytes: RandomBytes = {
  next: (length) => randomBytes(length),
};

/**
 * A password for a private demo account outside the emulator (D3): 15 random bytes in base64url, so
 * 20 characters and 120 bits, as many as an invitation code. Above the 15 characters of D-PASSWORD15,
 * and with no mark that a terminal or a password manager could change.
 */
export const nodeRandomPasswords: PasswordSource = {
  next: () => randomBytes(15).toString('base64url'),
};
