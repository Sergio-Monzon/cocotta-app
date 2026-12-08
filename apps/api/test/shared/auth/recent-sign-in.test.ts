import { describe, expect, it } from 'vitest';

import { RECENT_SIGN_IN_MS, signedInRecently } from '../../../src/shared/auth/recent-sign-in.js';

const NOW = new Date('2026-12-08T10:00:00Z');
const MINUTE = 60 * 1000;

// D-DELETERECENT: deleting the account asks for a sign-in of 5 minutes ago at most (ADR-0011).
describe('signedInRecently', () => {
  it('is 5 minutes', () => {
    expect(RECENT_SIGN_IN_MS).toBe(5 * MINUTE);
  });

  it('takes a sign-in of exactly 5 minutes ago, and refuses one a millisecond older', () => {
    expect(signedInRecently(new Date(NOW.getTime() - 5 * MINUTE), NOW)).toBe(true);
    expect(signedInRecently(new Date(NOW.getTime() - 5 * MINUTE - 1), NOW)).toBe(false);
  });

  it('takes a sign-in of this very instant', () => {
    expect(signedInRecently(NOW, NOW)).toBe(true);
  });

  // `auth_time` counts in whole seconds, and the clocks of Google and the API may differ a little.
  it('takes a sign-in a little after the clock of the API', () => {
    expect(signedInRecently(new Date(NOW.getTime() + 1000), NOW)).toBe(true);
  });

  // No clock is 5 minutes ahead of the other: a later sign-in is not a recent one (review of T13.1).
  it('takes a sign-in up to 5 minutes after the clock of the API, and refuses one later', () => {
    expect(signedInRecently(new Date(NOW.getTime() + 5 * MINUTE), NOW)).toBe(true);
    expect(signedInRecently(new Date(NOW.getTime() + 5 * MINUTE + 1), NOW)).toBe(false);
    expect(signedInRecently(new Date(NOW.getTime() + 60 * MINUTE), NOW)).toBe(false);
  });

  // A token with no `auth_time` gives an instant that is not a number: never recent.
  it('refuses a sign-in with no instant', () => {
    expect(signedInRecently(new Date(Number.NaN), NOW)).toBe(false);
  });
});
