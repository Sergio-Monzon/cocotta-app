import { afterEach, describe, expect, it, vi } from 'vitest';

import { deviceZone } from '../../../src/features/sign-up/device-zone';

/** The zone of the demo accounts (D-TZ), which c4 uses when the browser does not know its own. */
const FALLBACK = 'Europe/Madrid';

/** The name that `Intl` gives a zone in Spanish, as c4 shows it. */
function nameOf(zone: string): string | undefined {
  return new Intl.DateTimeFormat('es-ES', { timeZone: zone, timeZoneName: 'long' })
    .formatToParts(new Date())
    .find((part) => part.type === 'timeZoneName')?.value;
}

/** The browser says that its zone is `zone`, once: the next read of the zone is the one of c4. */
function browserZoneIs(zone: string | undefined): void {
  const options = Intl.DateTimeFormat().resolvedOptions();
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValueOnce({
    ...options,
    timeZone: zone,
  } as Intl.ResolvedDateTimeFormatOptions);
}

describe('deviceZone', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('gives the zone of the device, with the name that Intl gives it in Spanish', () => {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;

    expect(deviceZone()).toEqual({ id: zone, name: nameOf(zone) });
  });

  // D-TZFALLBACK: a browser may not know its zone. `Intl` then names it «Etc/Unknown», which it
  // refuses to format and the API refuses as `TIME_ZONE_INVALID`, or gives none at all.
  it.each([
    ['«Etc/Unknown»', 'Etc/Unknown'],
    ['no zone', undefined],
    ['an empty zone', ''],
    ['a zone that Intl does not know', 'Mars/Olympus_Mons'],
  ])('uses Europe/Madrid, with its name, when the browser gives %s', (_name, zone) => {
    browserZoneIs(zone);

    expect(deviceZone()).toEqual({ id: FALLBACK, name: nameOf(FALLBACK) });
  });

  it('names the zone with its identifier when Intl cannot name it', () => {
    vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts').mockImplementationOnce(() => {
      throw new RangeError('Unsupported time zone');
    });

    const zone = deviceZone();

    expect(zone.name).toBe(zone.id);
  });
});
