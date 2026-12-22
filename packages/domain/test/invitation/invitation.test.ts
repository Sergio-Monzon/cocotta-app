import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import {
  checkInvitation,
  INVITATION_VALIDITY_HOURS,
  invitationExpiresAt,
  isInvitationSpent,
  MAX_TAKEN_EMAIL_ATTEMPTS,
  type InvitationState,
} from '../../src/invitation/invitation.js';

// Sources: D-INVITECODE (one use and 14 days; the errors say whether it was used or expired, and
// nothing else), D-CODEATTEMPTS (three sign-ups with an email that already has an account spend
// the code), ADR-0011 (used, spent, expired or not found, in that order) and the migration of the
// invitations (336 hours at most; `expires_at` is the first instant the code no longer works; from
// 0 to 3 attempts).

const at = (iso: string) => new Date(iso);
const HOUR = 60 * 60 * 1000;

const fresh: InvitationState = {
  expiresAt: at('2026-12-10T09:00:00Z'),
  usedAt: null,
  takenEmailAttempts: 0,
};

describe('D-INVITECODE: 14 days, as 336 hours', () => {
  it('publishes the 336 hours', () => {
    expect(INVITATION_VALIDITY_HOURS).toBe(14 * 24);
  });

  it('expires 336 hours after it is created, also across a change of the clocks', () => {
    // Madrid goes back to winter time on 25/10/2026: 336 hours later is 14 days later in UTC.
    expect(invitationExpiresAt(at('2026-10-20T10:00:00Z'))).toEqual(at('2026-11-03T10:00:00Z'));
  });

  it('property: the expiry is exactly 336 hours later, as the check of the table allows', async () => {
    await fc.assert(
      fc.property(
        fc.date({ min: new Date(0), max: new Date(Date.UTC(9999, 0, 1)), noInvalidDate: true }),
        (createdAt) => {
          expect(invitationExpiresAt(createdAt).getTime() - createdAt.getTime()).toBe(336 * HOUR);
        },
      ),
    );
  });

  it('works until the instant before its expiry', () => {
    expect(checkInvitation(fresh, at('2026-12-10T08:59:59.999Z'))).toEqual({ ok: true });
  });

  it('no longer works at the instant of its expiry, the first one at which it does not', () => {
    expect(checkInvitation(fresh, fresh.expiresAt)).toEqual({ ok: false, refusal: 'expired' });
  });
});

describe('D-INVITECODE: one use', () => {
  it('refuses a code already used', () => {
    const used = { ...fresh, usedAt: at('2026-12-01T09:00:00Z') };

    expect(checkInvitation(used, at('2026-12-02T09:00:00Z'))).toEqual({
      ok: false,
      refusal: 'used',
    });
  });

  it('refuses a code that does not exist', () => {
    expect(checkInvitation(undefined, at('2026-12-02T09:00:00Z'))).toEqual({
      ok: false,
      refusal: 'not_found',
    });
  });
});

describe('D-CODEATTEMPTS: three sign-ups with an email that has an account spend the code', () => {
  it('publishes the three attempts', () => {
    expect(MAX_TAKEN_EMAIL_ATTEMPTS).toBe(3);
  });

  it.each([
    [0, false],
    [1, false],
    [2, false],
    [3, true],
  ])('with %i attempts, the code is spent: %s', (attempts, spent) => {
    expect(isInvitationSpent(attempts)).toBe(spent);
  });

  it('keeps the code working after the second attempt and spends it at the third', () => {
    const now = at('2026-12-02T09:00:00Z');
    const afterAttempts = (takenEmailAttempts: number) =>
      checkInvitation({ ...fresh, takenEmailAttempts }, now);

    expect(afterAttempts(2)).toEqual({ ok: true });
    expect(afterAttempts(3)).toEqual({ ok: false, refusal: 'spent' });
  });
});

describe('ADR-0011: used, spent, expired, in that order', () => {
  const now = at('2026-12-20T09:00:00Z');

  it.each([
    ['used before spent', { usedAt: at('2026-12-01T09:00:00Z'), takenEmailAttempts: 3 }, 'used'],
    ['used before expired', { usedAt: at('2026-12-01T09:00:00Z') }, 'used'],
    ['spent before expired', { takenEmailAttempts: 3 }, 'spent'],
  ])('reports %s', (_description, state, refusal) => {
    expect(checkInvitation({ ...fresh, ...state }, now)).toEqual({ ok: false, refusal });
  });

  it('property: the refusal is the first rule that fails, and the code works only if none does', async () => {
    const state = fc.record({
      expiresAt: fc.integer({ min: 0, max: 10 }).map((days) => new Date(Date.UTC(2026, 11, days))),
      usedAt: fc.option(fc.constant(at('2026-11-01T00:00:00Z')), { nil: null }),
      takenEmailAttempts: fc.integer({ min: 0, max: 3 }),
    });
    const instant = fc
      .integer({ min: 0, max: 10 })
      .map((days) => new Date(Date.UTC(2026, 11, days)));

    await fc.assert(
      fc.property(state, instant, (invitation, moment) => {
        const expected =
          invitation.usedAt !== null
            ? 'used'
            : invitation.takenEmailAttempts >= 3
              ? 'spent'
              : moment >= invitation.expiresAt
                ? 'expired'
                : undefined;

        expect(checkInvitation(invitation, moment)).toEqual(
          expected === undefined ? { ok: true } : { ok: false, refusal: expected },
        );
      }),
    );
  });
});
