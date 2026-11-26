/**
 * When an account may change its alias: once every 30 days (D-ALIASFREQ), counted from the sign-up
 * too (D-ALIASFIRST), from 00:00 of the day 30 days after the day of the last change, both in the
 * account's time zone (ADR-0013 § 7). Days, not 720 hours, so that the date shown in Ajustes
 * (`ajustes.alias.proximo`) is the moment the change opens.
 */
import { addDays, localDateOf, type LocalDate } from '../time-zone/local-date.js';

/** D-ALIASFREQ. */
export const ALIAS_CHANGE_INTERVAL_DAYS = 30;

export interface AliasChangeWindow {
  /** Whether the alias can change at `now`. */
  readonly allowed: boolean;
  /** The first local day on which it can, for `ajustes.alias.proximo` and `alias.cambiar.espera`. */
  readonly firstAllowedOn: LocalDate;
}

export interface AliasChangeInput {
  /** `alias_changed_at`: the last change, or the sign-up. */
  readonly lastChangedAt: Date;
  /** The zone in force for the account at `now` (`effectiveTimeZone`). */
  readonly timeZone: string;
  /** From the `Clock` of the API. */
  readonly now: Date;
}

/**
 * Both days are counted in the same zone. Comparing days, not instants, also covers a day whose
 * 00:00 does not exist because the clocks jump at midnight: the change opens at its first instant.
 */
export function aliasChangeWindow({
  lastChangedAt,
  timeZone,
  now,
}: AliasChangeInput): AliasChangeWindow {
  const firstAllowedOn = addDays(localDateOf(lastChangedAt, timeZone), ALIAS_CHANGE_INTERVAL_DAYS);
  return { allowed: localDateOf(now, timeZone) >= firstAllowedOn, firstAllowedOn };
}
