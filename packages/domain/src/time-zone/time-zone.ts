/**
 * The time zone of an account (D-TZ and D-TZPICK).
 *
 * - It is an IANA zone, detected with `Intl` at sign-up, and stored as `Intl` names it.
 * - A change counts from the next local day, in the zone in force when it was asked for. Until that
 *   day, the account keeps its zone and the new one waits as pending, as in the columns
 *   `pending_time_zone` and `pending_time_zone_starts_on` of `accounts`.
 */
import { addDays, localDateOf, type LocalDate } from './local-date.js';

export interface PendingTimeZone {
  readonly timeZone: string;
  /** The first local day of the new zone, counted in the current one. */
  readonly startsOn: LocalDate;
}

export interface AccountTimeZone {
  readonly timeZone: string;
  readonly pending: PendingTimeZone | null;
}

export type TimeZoneViolation = 'invalid_time_zone';

export type TimeZoneResult =
  | { readonly ok: true; readonly timeZone: string }
  | { readonly ok: false; readonly violation: TimeZoneViolation };

export type TimeZoneChange =
  | { readonly ok: true; readonly account: AccountTimeZone }
  | { readonly ok: false; readonly violation: TimeZoneViolation };

/**
 * `Intl` also takes offsets such as «+01:00», which are not IANA zones and have no summer time.
 * Every IANA name starts with a letter.
 */
const STARTS_AS_A_NAME = /^[A-Za-z]/u;

/**
 * Returns the zone as `Intl` names it, or a violation if it is not an IANA zone that this runtime
 * knows. `Intl` ignores case and may give a link its own name: Node 24 stores Asia/Kolkata as
 * Asia/Calcutta. Two names of the same zone are therefore the same zone once parsed.
 */
export function parseTimeZone(text: string): TimeZoneResult {
  if (!STARTS_AS_A_NAME.test(text)) return { ok: false, violation: 'invalid_time_zone' };
  try {
    const { timeZone } = new Intl.DateTimeFormat('en-US', { timeZone: text }).resolvedOptions();
    return { ok: true, timeZone };
  } catch {
    // `Intl` throws a RangeError for a zone it does not know.
    return { ok: false, violation: 'invalid_time_zone' };
  }
}

/** The local day after the one of `now`, in `timeZone`: where a change of zone starts (D-TZ). */
export function nextLocalDay(now: Date, timeZone: string): LocalDate {
  return addDays(localDateOf(now, timeZone), 1);
}

/** The zone in force at `instant`: the pending one from the first instant of its day. */
export function effectiveTimeZone(account: AccountTimeZone, instant: Date): string {
  const { pending } = account;
  if (pending !== null && localDateOf(instant, account.timeZone) >= pending.startsOn) {
    return pending.timeZone;
  }
  return account.timeZone;
}

/**
 * What the account stores after asking for `requested` at `now` (D-TZ, D-TZPICK).
 *
 * A pending change that has already started is settled first. Asking for the zone in force cancels
 * any pending change; asking for another schedules it from the next local day, replacing any other
 * that was waiting. Today never changes zone, so «today» stays the same day.
 */
export function scheduleTimeZoneChange(
  account: AccountTimeZone,
  requested: string,
  now: Date,
): TimeZoneChange {
  const parsed = parseTimeZone(requested);
  if (!parsed.ok) return parsed;

  const current = effectiveTimeZone(account, now);
  if (parsed.timeZone === current) {
    return { ok: true, account: { timeZone: current, pending: null } };
  }
  return {
    ok: true,
    account: {
      timeZone: current,
      pending: { timeZone: parsed.timeZone, startsOn: nextLocalDay(now, current) },
    },
  };
}
