import {
  formatInvitationCode,
  INVITATION_CODE_LENGTH,
  invitationCodeFromRandom,
  invitationExpiresAt,
} from '@cocotta/domain';

import type { Clock } from '../../../shared/clock/clock.js';
import type { InvitationCodeHash } from '../ports/invitation-code-hash.js';
import type { InvitationStore } from '../ports/invitation-store.js';
import type { RandomBytes } from '../ports/random-bytes.js';

/** What the PO gets, once: the code to hand over, and when it stops working. */
export interface CreatedInvitation {
  /** In six groups of four, as `0123-4567-89AB-CDEF-GHJK-MNPQ`. Nothing keeps it. */
  code: string;
  expiresAt: Date;
}

/**
 * The invitation that the PO creates with a script (D-INVITECODE, ADR-0011, T9):
 *
 * 1. 24 random bytes, one for each symbol of the code (`invitationCodeFromRandom`);
 * 2. the instant of the clock, and the expiry 336 hours later (`invitationExpiresAt`);
 * 3. the SHA-256 of the canonical code, the only form of it that the table keeps.
 *
 * The code comes back only once the row is stored, so nobody holds a code that was never kept.
 */
export class CreateInvitation {
  constructor(
    private readonly store: InvitationStore,
    private readonly codeHash: InvitationCodeHash,
    private readonly random: RandomBytes,
    private readonly clock: Clock,
  ) {}

  async execute(): Promise<CreatedInvitation> {
    const code = invitationCodeFromRandom(this.random.next(INVITATION_CODE_LENGTH));
    const createdAt = this.clock.now();
    const expiresAt = invitationExpiresAt(createdAt);
    await this.store.insert({ codeHash: this.codeHash.of(code), createdAt, expiresAt });
    return { code: formatInvitationCode(code), expiresAt };
  }
}
