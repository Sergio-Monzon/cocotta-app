import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { addDays, localDateOf } from '../../src/time-zone/local-date.js';
import {
  changeTimeZone,
  effectiveTimeZone,
  nextLocalDay,
  parseTimeZone,
  scheduleTimeZoneChange,
  settleTimeZone,
  type AccountTimeZone,
} from '../../src/time-zone/time-zone.js';

// Sources: D-TZ (an IANA zone, detected with `Intl` at sign-up; a change counts from the next day),
// D-TZPICK (Ajustes offers the zone of the device) and the migration of the accounts (the pending
// zone and its first local day, in the current zone; never the same as the current one).

const at = (iso: string) => new Date(iso);
const MADRID: AccountTimeZone = { timeZone: 'Europe/Madrid', pending: null };
const ZONES = ['Europe/Madrid', 'America/Mexico_City', 'Pacific/Kiritimati', 'Pacific/Pago_Pago'];

/** Instants from 2000 to 2100. */
const instant = fc
  .integer({ min: Date.UTC(2000, 0, 1), max: Date.UTC(2100, 0, 1) })
  .map((ms) => new Date(ms));

describe('D-TZ: an IANA time zone', () => {
  it.each(['Europe/Madrid', 'America/Mexico_City', 'Pacific/Kiritimati', 'UTC', 'Etc/GMT+1'])(
    'accepts %s as it is',
    (timeZone) => {
      expect(parseTimeZone(timeZone)).toEqual({ ok: true, timeZone });
    },
  );

  it('stores the spelling of `Intl`, whatever the case it was written in', () => {
    expect(parseTimeZone('europe/madrid')).toEqual({ ok: true, timeZone: 'Europe/Madrid' });
  });

  it('accepts a zone that a browser names otherwise, and stores the name of this runtime', () => {
    // Firefox says Asia/Kolkata, and the `Intl` of Node 24 calls it Asia/Calcutta. Both are IANA.
    const result = parseTimeZone('Asia/Kolkata');

    expect(result.ok).toBe(true);
    expect(parseTimeZone(result.ok ? result.timeZone : '')).toEqual(result);
  });

  it.each([
    ['an offset, which has no summer time', '+01:00'],
    ['a negative offset', '-05:00'],
    ['an offset without its colon', '+0100'],
    ['a zone that does not exist', 'Mars/Olympus'],
    ['nothing', ''],
    ['a zone with a space in front', ' Europe/Madrid'],
    ['a zone with a line feed after it', 'Europe/Madrid\n'],
  ])('rejects %s', (_description, text) => {
    expect(parseTimeZone(text)).toEqual({ ok: false, violation: 'invalid_time_zone' });
  });

  it('property: every zone that `Intl` lists is accepted, and its stored name is stable', async () => {
    await fc.assert(
      fc.property(fc.constantFrom(...Intl.supportedValuesOf('timeZone')), (timeZone) => {
        const result = parseTimeZone(timeZone);
        if (!result.ok) throw new Error(`${timeZone} should have been accepted`);

        expect(parseTimeZone(result.timeZone)).toEqual(result);
      }),
    );
  });
});

describe('D-TZ: a change of zone counts from the next local day, in the current zone', () => {
  it('starts on the next day of Madrid, one minute before midnight there', () => {
    expect(nextLocalDay(at('2026-11-26T22:59:00Z'), 'Europe/Madrid')).toBe('2026-11-27');
  });

  it('starts on the day after, once midnight has passed in Madrid', () => {
    expect(nextLocalDay(at('2026-11-26T23:00:00Z'), 'Europe/Madrid')).toBe('2026-11-28');
  });

  it('schedules the zone of the device from the next day, and keeps today as it is', () => {
    const change = scheduleTimeZoneChange(
      MADRID,
      'America/Mexico_City',
      at('2026-11-26T12:00:00Z'),
    );

    expect(change).toEqual({
      ok: true,
      account: {
        timeZone: 'Europe/Madrid',
        pending: { timeZone: 'America/Mexico_City', startsOn: '2026-11-27' },
      },
    });
  });

  it('rejects a zone that is not IANA, and changes nothing', () => {
    expect(scheduleTimeZoneChange(MADRID, '+01:00', at('2026-11-26T12:00:00Z'))).toEqual({
      ok: false,
      violation: 'invalid_time_zone',
    });
  });

  it('cancels a pending change when the request is the zone in force, in any case', () => {
    const account: AccountTimeZone = {
      timeZone: 'Europe/Madrid',
      pending: { timeZone: 'America/Mexico_City', startsOn: '2026-11-27' },
    };

    expect(scheduleTimeZoneChange(account, 'europe/madrid', at('2026-11-26T12:00:00Z'))).toEqual({
      ok: true,
      account: MADRID,
    });
  });

  it('replaces a pending change that has not started with the new one', () => {
    const account: AccountTimeZone = {
      timeZone: 'Europe/Madrid',
      pending: { timeZone: 'America/Mexico_City', startsOn: '2026-11-27' },
    };

    expect(scheduleTimeZoneChange(account, 'Europe/Lisbon', at('2026-11-26T12:00:00Z'))).toEqual({
      ok: true,
      account: {
        timeZone: 'Europe/Madrid',
        pending: { timeZone: 'Europe/Lisbon', startsOn: '2026-11-27' },
      },
    });
  });

  it('settles a pending change that has started before scheduling another', () => {
    const account: AccountTimeZone = {
      timeZone: 'Europe/Madrid',
      pending: { timeZone: 'America/Mexico_City', startsOn: '2026-11-27' },
    };

    // 2026-11-28T03:00Z is still 27/11 in Mexico City, so the next day there is 28/11.
    expect(scheduleTimeZoneChange(account, 'Europe/Lisbon', at('2026-11-28T03:00:00Z'))).toEqual({
      ok: true,
      account: {
        timeZone: 'America/Mexico_City',
        pending: { timeZone: 'Europe/Lisbon', startsOn: '2026-11-28' },
      },
    });
  });

  it('property: a change never moves today, and is in force from the start of its day', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...ZONES),
        fc.constantFrom(...ZONES),
        instant,
        (current, requested, now) => {
          const account: AccountTimeZone = { timeZone: current, pending: null };
          const change = scheduleTimeZoneChange(account, requested, now);
          if (!change.ok) throw new Error(`${requested} should have been accepted`);
          const { pending } = change.account;

          expect(effectiveTimeZone(change.account, now)).toBe(current);
          expect(pending?.timeZone).toBe(requested === current ? undefined : requested);
          if (pending === null) return;
          expect(pending.startsOn).toBe(addDays(localDateOf(now, current), 1));
        },
      ),
    );
  });

  it('property: what is stored fits the checks of the accounts table', async () => {
    const pendingAccount = fc.record({
      timeZone: fc.constantFrom(...ZONES),
      pending: fc.option(
        fc.record({
          timeZone: fc.constantFrom(...ZONES),
          startsOn: fc.constantFrom('2026-01-01', '2050-06-15', '2099-12-31'),
        }),
        { nil: null },
      ),
    });

    await fc.assert(
      fc.property(pendingAccount, fc.constantFrom(...ZONES), instant, (account, requested, now) => {
        const change = scheduleTimeZoneChange(account, requested, now);
        if (!change.ok) throw new Error(`${requested} should have been accepted`);

        expect(change.account.pending?.timeZone).not.toBe(change.account.timeZone);
      }),
    );
  });
});

describe('D-TZ: the zone in force at an instant', () => {
  const account: AccountTimeZone = {
    timeZone: 'Europe/Madrid',
    pending: { timeZone: 'America/Mexico_City', startsOn: '2026-11-27' },
  };

  it('is the current zone without a pending change', () => {
    expect(effectiveTimeZone(MADRID, at('2030-01-01T00:00:00Z'))).toBe('Europe/Madrid');
  });

  it('is the current zone until the last instant of the day before, in that zone', () => {
    expect(effectiveTimeZone(account, at('2026-11-26T22:59:59.999Z'))).toBe('Europe/Madrid');
  });

  it('is the pending zone from the first instant of its day, in the current zone', () => {
    expect(effectiveTimeZone(account, at('2026-11-26T23:00:00Z'))).toBe('America/Mexico_City');
  });

  it('property: it changes once, and never back', async () => {
    await fc.assert(
      fc.property(instant, instant, (one, other) => {
        const [earlier, later] = one <= other ? [one, other] : [other, one];
        const switched = (moment: Date) => effectiveTimeZone(account, moment) !== 'Europe/Madrid';

        expect(switched(earlier) && !switched(later)).toBe(false);
      }),
    );
  });
});

// What `GET /me` shows: the zone in force, and the pending change only while it waits for its day.
// Nothing is written: the row keeps the pending change until the next change of zone settles it.
describe('D-TZ: the zone of the account as it stands at an instant', () => {
  const account: AccountTimeZone = {
    timeZone: 'Europe/Madrid',
    pending: { timeZone: 'America/Mexico_City', startsOn: '2026-11-27' },
  };

  it('is the account itself without a pending change', () => {
    expect(settleTimeZone(MADRID, at('2030-01-01T00:00:00Z'))).toEqual(MADRID);
  });

  it('keeps the pending change until the last instant of the day before, in the current zone', () => {
    expect(settleTimeZone(account, at('2026-11-26T22:59:59.999Z'))).toEqual(account);
  });

  it('makes the pending zone the current one from the first instant of its day', () => {
    expect(settleTimeZone(account, at('2026-11-26T23:00:00Z'))).toEqual({
      timeZone: 'America/Mexico_City',
      pending: null,
    });
  });

  it('property: it keeps the zone in force, and settling twice changes nothing more', async () => {
    await fc.assert(
      fc.property(instant, (now) => {
        const settled = settleTimeZone(account, now);

        expect(settled.timeZone).toBe(effectiveTimeZone(account, now));
        expect(effectiveTimeZone(settled, now)).toBe(effectiveTimeZone(account, now));
        expect(settleTimeZone(settled, now)).toEqual(settled);
      }),
    );
  });
});

// `PATCH /me` checks the zone before it opens its transaction, and changes the row inside it.
describe('D-TZ: a change to a zone that was already accepted', () => {
  it('property: is what scheduling the change of the zone as written gives', async () => {
    await fc.assert(
      fc.property(
        fc.constantFrom(...ZONES),
        fc.constantFrom(...ZONES),
        instant,
        (current, requested, now) => {
          const account: AccountTimeZone = { timeZone: current, pending: null };
          const parsed = parseTimeZone(requested.toLowerCase());
          if (!parsed.ok) throw new Error(`${requested} should have been accepted`);

          expect(scheduleTimeZoneChange(account, requested.toLowerCase(), now)).toEqual({
            ok: true,
            account: changeTimeZone(account, parsed.timeZone, now),
          });
        },
      ),
    );
  });
});
