/**
 * Local days: the calendar day of an instant in a time zone, as the account sees it.
 *
 * «Today» is that of the account's time zone, never the server's nor UTC (`.claude/rules/api.md`).
 * The instant and the zone always come in as arguments. `Intl` is part of JavaScript and reads
 * nothing from the machine when it is given a `timeZone`, so the domain may use it (ADR-0004).
 */

/**
 * A calendar day as `YYYY-MM-DD`, the text in which the database returns a `date`
 * (`.claude/rules/api.md`). With four digits for the year, two days compare as plain strings.
 */
export type LocalDate = string;

/** The day of `instant` on the clocks of `timeZone`. */
export function localDateOf(instant: Date, timeZone: string): LocalDate {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(instant);

  const fields = { year: '', month: '', day: '' };
  for (const { type, value } of parts) {
    if (type === 'year' || type === 'month' || type === 'day') fields[type] = value;
  }
  return `${fields.year.padStart(4, '0')}-${fields.month}-${fields.day}`;
}

/** The day of a UTC instant, with the year in four digits. */
function utcDateOf(instant: Date): LocalDate {
  const year = String(instant.getUTCFullYear()).padStart(4, '0');
  const month = String(instant.getUTCMonth() + 1).padStart(2, '0');
  const day = String(instant.getUTCDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * The day `days` after `date`, or before it if `days` is negative. Calendar days, not 24 hours,
 * so a change of the clocks does not move it. Throws on a text that is not a day of the calendar.
 */
export function addDays(date: LocalDate, days: number): LocalDate {
  // `setUTCFullYear` takes years below 100 as they are; `Date.UTC` would add 1900 to them.
  const instant = new Date(0);
  instant.setUTCFullYear(
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)) - 1,
    Number(date.slice(8, 10)),
  );
  // A day such as 30/2 rolls over into March, so only a day that comes back unchanged is one.
  if (utcDateOf(instant) !== date) {
    throw new RangeError('A local date is written as YYYY-MM-DD, and has to exist.');
  }
  instant.setUTCDate(instant.getUTCDate() + days);
  return utcDateOf(instant);
}

/** The Monday of the week of `date`, which goes on until Sunday. */
export function startOfWeek(date: LocalDate): LocalDate {
  // `addDays` also refuses what is not a day.
  const sundayFirst = new Date(`${addDays(date, 0)}T00:00:00Z`).getUTCDay();
  return addDays(date, -((sundayFirst + 6) % 7));
}
