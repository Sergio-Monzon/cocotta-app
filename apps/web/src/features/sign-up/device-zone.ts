// The zone of the device (G2 § 15, «La zona horaria en c4»; D-TZ). c4 names it and never asks for
// it: the note under the alias says which one the browser has and that it is changed in Ajustes,
// where T12 will let the account keep another one (D-TZPICK). The API stores the identifier.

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

/**
 * The zone of the device that shows the page, read from `Intl` and never kept: the person may change
 * it in the device, and c4 names the one that the browser has then.
 */
export function deviceZone(): DeviceZone {
  const id = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const name =
    new Intl.DateTimeFormat(LANGUAGE, { timeZone: id, timeZoneName: 'long' })
      .formatToParts(new Date())
      .find((part) => part.type === 'timeZoneName')?.value ?? id;
  return { id, name };
}
