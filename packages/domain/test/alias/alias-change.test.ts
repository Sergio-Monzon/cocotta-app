import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { ALIAS_CHANGE_INTERVAL_DAYS, aliasChangeWindow } from '../../src/alias/alias-change.js';

// Sources: D-ALIASFREQ (once every 30 days; Ajustes shows from which date, `ajustes.alias.proximo`,
// and the backend checks it), D-ALIASFIRST (the sign-up counts as a change) and ADR-0013 § 7 (from
// 00:00 of the day 30 days after the day of the last change, in the account's time zone).

const at = (iso: string) => new Date(iso);
const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

/** Instants from 2000 to 2100. */
const instant = fc
  .integer({ min: Date.UTC(2000, 0, 1), max: Date.UTC(2100, 0, 1) })
  .map((ms) => new Date(ms));
const timeZone = fc.constantFrom(
  'Europe/Madrid',
  'America/Santiago',
  'Pacific/Kiritimati',
  'Pacific/Pago_Pago',
  'Australia/Lord_Howe',
);

describe('D-ALIASFREQ: once every 30 days, counted in local days', () => {
  it('publishes the 30 days', () => {
    expect(ALIAS_CHANGE_INTERVAL_DAYS).toBe(30);
  });

  const lastChangedAt = at('2026-11-26T09:00:00Z');

  it('shows in Ajustes the day 30 days after the day of the last change', () => {
    const window = aliasChangeWindow({
      lastChangedAt,
      timeZone: 'Europe/Madrid',
      now: lastChangedAt,
    });

    expect(window).toEqual({ allowed: false, firstAllowedOn: '2026-12-26' });
  });

  it('refuses at 23:59:59 of the day before, in Madrid', () => {
    const now = at('2026-12-25T22:59:59.999Z');

    expect(aliasChangeWindow({ lastChangedAt, timeZone: 'Europe/Madrid', now }).allowed).toBe(
      false,
    );
  });

  it('allows it from 00:00 of that day, in Madrid', () => {
    const now = at('2026-12-25T23:00:00Z');

    expect(aliasChangeWindow({ lastChangedAt, timeZone: 'Europe/Madrid', now })).toEqual({
      allowed: true,
      firstAllowedOn: '2026-12-26',
    });
  });

  it('counts the day of the change in the zone of the account, not in UTC', () => {
    // 23:30 of 26/11 in UTC is already 27/11 in Madrid.
    const window = aliasChangeWindow({
      lastChangedAt: at('2026-11-26T23:30:00Z'),
      timeZone: 'Europe/Madrid',
      now: at('2026-11-26T23:30:00Z'),
    });

    expect(window.firstAllowedOn).toBe('2026-12-27');
  });

  it('keeps 30 days across the change to summer time', () => {
    const window = aliasChangeWindow({
      lastChangedAt: at('2027-03-01T12:00:00Z'),
      timeZone: 'Europe/Madrid',
      now: at('2027-03-30T22:00:00Z'),
    });

    // 22:00 of 30/3 in UTC is 00:00 of 31/3 in Madrid, already in summer time.
    expect(window).toEqual({ allowed: true, firstAllowedOn: '2027-03-31' });
  });

  it('allows it from the first instant of a day that has no 00:00, in Santiago de Chile', () => {
    const lastChange = at('2026-08-07T15:00:00Z');

    expect(
      aliasChangeWindow({
        lastChangedAt: lastChange,
        timeZone: 'America/Santiago',
        now: at('2026-09-06T03:59:59.999Z'),
      }).allowed,
    ).toBe(false);
    expect(
      aliasChangeWindow({
        lastChangedAt: lastChange,
        timeZone: 'America/Santiago',
        now: at('2026-09-06T04:00:00Z'),
      }),
    ).toEqual({ allowed: true, firstAllowedOn: '2026-09-06' });
  });

  it('refuses when the clock is behind the last change', () => {
    const window = aliasChangeWindow({
      lastChangedAt,
      timeZone: 'Europe/Madrid',
      now: at('2026-11-25T09:00:00Z'),
    });

    expect(window.allowed).toBe(false);
  });

  it('property: never before 29 days, less a change of the clocks, and always after 31', async () => {
    await fc.assert(
      fc.property(
        instant,
        fc.integer({ min: 0, max: 40 * DAY }),
        timeZone,
        (last, elapsed, zone) => {
          const now = new Date(last.getTime() + elapsed);
          const { allowed } = aliasChangeWindow({ lastChangedAt: last, timeZone: zone, now });

          if (elapsed < 29 * DAY - 2 * HOUR) expect(allowed).toBe(false);
          if (elapsed > 31 * DAY) expect(allowed).toBe(true);
        },
      ),
    );
  });

  it('property: once allowed, it stays allowed, and the date does not move', async () => {
    await fc.assert(
      fc.property(
        instant,
        fc.integer({ min: 0, max: 40 * DAY }),
        fc.integer({ min: 0, max: 40 * DAY }),
        timeZone,
        (last, one, other, zone) => {
          const window = (elapsed: number) =>
            aliasChangeWindow({
              lastChangedAt: last,
              timeZone: zone,
              now: new Date(last.getTime() + elapsed),
            });
          const [earlier, later] = [window(Math.min(one, other)), window(Math.max(one, other))];

          expect(earlier.allowed && !later.allowed).toBe(false);
          expect(later.firstAllowedOn).toBe(earlier.firstAllowedOn);
        },
      ),
    );
  });
});

describe('D-ALIASFIRST: the sign-up counts as a change', () => {
  it('makes whoever signs up wait 30 days, from the day of the sign-up', () => {
    const signedUpAt = at('2026-11-26T18:00:00Z');

    expect(
      aliasChangeWindow({ lastChangedAt: signedUpAt, timeZone: 'Europe/Madrid', now: signedUpAt }),
    ).toEqual({ allowed: false, firstAllowedOn: '2026-12-26' });
  });
});
