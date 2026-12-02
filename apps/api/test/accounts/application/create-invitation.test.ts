import { INVITATION_CODE_ALPHABET, parseInvitationCode } from '@cocotta/domain';
import { describe, expect, it } from 'vitest';

import { sha256InvitationCodeHash } from '../../../src/accounts/adapters/crypto/node-crypto.js';
import type {
  InvitationStore,
  NewInvitation,
} from '../../../src/accounts/application/ports/invitation-store.js';
import type { RandomBytes } from '../../../src/accounts/application/ports/random-bytes.js';
import { CreateInvitation } from '../../../src/accounts/application/use-cases/create-invitation.js';

const NOW = new Date('2026-12-02T10:00:00.000Z');
const HOUR = 60 * 60 * 1000;

/** The bytes 0, 1, 2…, so that each symbol of the code is the next one of the alphabet. */
const countingBytes: RandomBytes = {
  next: (length) => Uint8Array.from({ length }, (_, index) => index),
};

function recordingStore(): InvitationStore & { saved: NewInvitation[] } {
  const saved: NewInvitation[] = [];
  return {
    saved,
    insert: (invitation) => {
      saved.push(invitation);
      return Promise.resolve();
    },
  };
}

function createInvitation(store: InvitationStore, random: RandomBytes = countingBytes) {
  return new CreateInvitation(store, sha256InvitationCodeHash, random, { now: () => NOW });
}

describe('Creating an invitation (D-INVITECODE, ADR-0011)', () => {
  it('draws one random byte for each of the 24 symbols of the code', async () => {
    const lengths: number[] = [];
    const random: RandomBytes = {
      next: (length) => {
        lengths.push(length);
        return countingBytes.next(length);
      },
    };

    await createInvitation(recordingStore(), random).execute();

    expect(lengths).toEqual([24]);
  });

  it('shows the code in six groups of four, as the web reads it back', async () => {
    const { code } = await createInvitation(recordingStore()).execute();

    expect(code).toBe('0123-4567-89AB-CDEF-GHJK-MNPQ');
    expect(parseInvitationCode(code)).toEqual({
      ok: true,
      code: INVITATION_CODE_ALPHABET.slice(0, 24),
    });
  });

  it('stores only the SHA-256 of the canonical code, never the code', async () => {
    const store = recordingStore();

    const { code } = await createInvitation(store).execute();

    expect(store.saved).toHaveLength(1);
    const [saved] = store.saved;
    expect(Buffer.from(saved?.codeHash ?? []).toString('hex')).toBe(
      Buffer.from(sha256InvitationCodeHash.of(code.replaceAll('-', ''))).toString('hex'),
    );
    expect(JSON.stringify(saved)).not.toContain(code.replaceAll('-', ''));
  });

  it('creates it now, and makes it expire 336 hours later (D-INVITECODE)', async () => {
    const store = recordingStore();

    const { expiresAt } = await createInvitation(store).execute();

    expect(store.saved[0]?.createdAt).toEqual(NOW);
    expect(store.saved[0]?.expiresAt).toEqual(new Date(NOW.getTime() + 336 * HOUR));
    expect(expiresAt).toEqual(store.saved[0]?.expiresAt);
  });

  it('gives no code when the store fails, so nobody holds a code that was never kept', async () => {
    const failing: InvitationStore = { insert: () => Promise.reject(new Error('no database')) };

    await expect(createInvitation(failing).execute()).rejects.toThrow('no database');
  });
});
