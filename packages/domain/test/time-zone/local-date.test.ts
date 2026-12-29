import * as fc from 'fast-check';
import { describe, expect, it } from 'vitest';

import { addDays, localDateOf, startOfWeek } from '../../src/time-zone/local-date.js';

// Sources: `.claude/rules/api.md` («today» is that of the account's time zone, never the server's
// nor UTC) and the migration of the accounts (a day is a `date`, read as `YYYY-MM-DD`).

const at = (iso: string) => new Date(iso);

/** Instants from 1970 to 9999, whole milliseconds. */
const instant = fc
  .integer({ min: 0, max: Date.UTC(9999, 11, 31, 23, 59, 59, 999) })
  .map((ms) => new Date(ms));

describe('The local day of an instant, in a time zone', () => {
  it.each([
    ['Europe/Madrid', '2026-10-24T22:30:00Z', '2026-10-25'],
    ['UTC', '2026-10-24T22:30:00Z', '2026-10-24'],
    ['Pacific/Kiritimati', '2026-11-26T10:00:00Z', '2026-11-27'],
    ['Pacific/Pago_Pago', '2026-11-26T10:00:00Z', '2026-11-25'],
    ['America/Mexico_City', '2026-11-28T05:59:59.999Z', '2026-11-27'],
    ['America/Mexico_City', '2026-11-28T06:00:00Z', '2026-11-28'],
  ])('in %s, %s falls on %s', (timeZone, iso, date) => {
    expect(localDateOf(at(iso), timeZone)).toBe(date);
  });

  it('counts the day of the change to winter time once, with its 25 hours', () => {
    expect(localDateOf(at('2026-10-24T21:59:59.999Z'), 'Europe/Madrid')).toBe('2026-10-24');
    expect(localDateOf(at('2026-10-24T22:00:00Z'), 'Europe/Madrid')).toBe('2026-10-25');
    expect(localDateOf(at('2026-10-25T22:59:59.999Z'), 'Europe/Madrid')).toBe('2026-10-25');
    expect(localDateOf(at('2026-10-25T23:00:00Z'), 'Europe/Madrid')).toBe('2026-10-26');
  });

  it('starts a day that has no 00:00 at its first instant, as in Santiago de Chile', () => {
    // On 6/9/2026 the clocks of Santiago go from 23:59:59 of the day before to 01:00.
    expect(localDateOf(at('2026-09-06T03:59:59.999Z'), 'America/Santiago')).toBe('2026-09-05');
    expect(localDateOf(at('2026-09-06T04:00:00Z'), 'America/Santiago')).toBe('2026-09-06');
  });

  it('property: in UTC, it is the date of the ISO form', async () => {
    await fc.assert(
      fc.property(instant, (moment) => {
        expect(localDateOf(moment, 'UTC')).toBe(moment.toISOString().slice(0, 10));
      }),
    );
  });

  it('property: in any zone, it is the day of UTC, the one before or the one after', async () => {
    await fc.assert(
      fc.property(
        instant,
        fc.constantFrom(
          'Pacific/Kiritimati',
          'Pacific/Pago_Pago',
          'Europe/Madrid',
          'Asia/Kathmandu',
        ),
        (moment, timeZone) => {
          const utc = moment.toISOString().slice(0, 10);

          expect([addDays(utc, -1), utc, addDays(utc, 1)]).toContain(localDateOf(moment, timeZone));
        },
      ),
    );
  });
});

describe('Adding days to a local day', () => {
  it.each([
    ['2026-11-26', 30, '2026-12-26'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2026-02-28', 1, '2026-03-01'],
    ['2028-02-28', 1, '2028-02-29'],
    ['2026-03-01', -1, '2026-02-28'],
    ['0099-12-31', 1, '0100-01-01'],
  ])('%s plus %i days is %s', (date, days, expected) => {
    expect(addDays(date, days)).toBe(expected);
  });

  it.each([
    ['a day that does not exist', '2026-02-30'],
    ['a month that does not exist', '2026-13-01'],
    ['a year of two digits', '26-11-26'],
    ['a date with its time', '2026-11-26T00:00'],
    ['something else', 'tomorrow'],
    ['nothing', ''],
  ])('refuses %s', (_description, text) => {
    expect(() => addDays(text, 1)).toThrow(RangeError);
  });

  it('property: adding twice is adding the sum', async () => {
    const date = fc.integer({ min: 0, max: 2_900_000 }).map((days) => addDays('1970-01-01', days));

    await fc.assert(
      fc.property(
        date,
        fc.integer({ min: -400, max: 400 }),
        fc.integer({ min: -400, max: 400 }),
        (day, one, other) => {
          expect(addDays(addDays(day, one), other)).toBe(addDays(day, one + other));
        },
      ),
    );
  });

  it('property: a later day compares as later text, so days compare as plain strings', async () => {
    await fc.assert(
      fc.property(
        fc.integer({ min: 0, max: 2_900_000 }),
        fc.integer({ min: 1, max: 400 }),
        (offset, days) => {
          const day = addDays('1970-01-01', offset);

          expect(addDays(day, days) > day).toBe(true);
        },
      ),
    );
  });
});

// GRW-1: the week goes from Monday to Sunday.
describe('startOfWeek', () => {
  it.each([
    ['2026-12-28', '2026-12-28'],
    ['2026-12-29', '2026-12-28'],
    ['2027-01-03', '2026-12-28'],
    ['2027-01-04', '2027-01-04'],
    ['2024-02-29', '2024-02-26'],
  ])('gives the Monday of %s, %s', (date, monday) => {
    expect(startOfWeek(date)).toBe(monday);
  });

  it('refuses a text that is not a day', () => {
    expect(() => startOfWeek('2026-02-30')).toThrow(RangeError);
  });
});
