// The zone of the device (G2 § 15, «La zona horaria en c4»; D-TZ). c4 names it and never asks for
// it: the note under the alias says which one the browser has and that it is changed in Ajustes,
// where T12 will let the account keep another one (D-TZPICK). The API stores the identifier.
import { parseTimeZone } from '@cocotta/domain';

/**
 * The zone of the device, as c4 names it: the IANA identifier, such as `Europe/Madrid`, and the name
 * that `Intl` gives it in Spanish, such as «hora de Europa central». c10 shows the two, because two
 * zones may have the same name: Lisbon and the Canary Islands are «hora de Europa occidental».
 */
export interface DeviceZone {
  /** The IANA identifier of the zone, as the API keeps it. */
  readonly id: string;
  /** The name of that zone, in the language of the catalog. */
  readonly name: string;
}

/** The one language of the catalog of the web, which names the zone as c4 shows it. */
const LANGUAGE = 'es-ES';

/** What `Intl` says when the browser does not know the zone of the device. */
const UNKNOWN_ZONE = 'Etc/Unknown';

/**
 * The zone that c4 shows and sends when the browser does not know its own, or gives one that the API
 * would refuse as `TIME_ZONE_INVALID`: the zone of the demo accounts, which the person can change in
 * Ajustes (D-TZFALLBACK, D-TZPICK).
 */
const FALLBACK_ZONE = 'Europe/Madrid';

/** The zone of the browser if the rule of the domain takes it, as the API does; the fallback if not. */
function usableZone(zone: string | undefined): string {
  if (zone === undefined || zone === '' || zone === UNKNOWN_ZONE) return FALLBACK_ZONE;
  return parseTimeZone(zone).ok ? zone : FALLBACK_ZONE;
}

/**
 * The name that `Intl` gives the zone, or its identifier when `Intl` cannot name it. Ajustes names
 * the zone of the account with it too, as c4 names that of the device.
 */
export function zoneName(id: string): string {
  try {
    return (
      new Intl.DateTimeFormat(LANGUAGE, { timeZone: id, timeZoneName: 'long' })
        .formatToParts(new Date())
        .find((part) => part.type === 'timeZoneName')?.value ?? id
    );
  } catch {
    // `Intl` throws a RangeError for a zone it cannot name; the identifier still says which one.
    return id;
  }
}

/**
 * The zone of the device that shows the page, read from `Intl` and never kept: the person may change
 * it in the device, and c4 names the one that the browser has then. Never throws: a browser that
 * does not know its zone gets Europe/Madrid (D-TZFALLBACK).
 */
export function deviceZone(): DeviceZone {
  const id = usableZone(Intl.DateTimeFormat().resolvedOptions().timeZone);
  return { id, name: zoneName(id) };
}
