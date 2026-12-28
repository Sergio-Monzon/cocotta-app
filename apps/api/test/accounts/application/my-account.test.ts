import { describe, expect, it } from 'vitest';

import type { AccountSettings } from '../../../src/accounts/application/ports/account-settings-store.js';
import { GetMyAccount } from '../../../src/accounts/application/use-cases/get-my-account.js';
import { UpdateMyAccount } from '../../../src/accounts/application/use-cases/update-my-account.js';
import type { SignedInAccount } from '../../../src/shared/auth/signed-in-account.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import {
  fakeAccountPhotos,
  fakeAccountSettingsStore,
  settingsOf,
} from '../../support/account-settings-fakes.js';
import { fixedClock } from '../../support/sign-up-fakes.js';

const ANA = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
const BEA = '0b9d2c4e-1f3a-4d5b-8c6e-7a9f0e1d2c3b';

function signedIn(id: string, emailVerified = true): SignedInAccount {
  return { id, emailVerified, signedInAt: new Date('2026-12-02T08:00:00Z') };
}

// 2026-12-02 at 11:00 in Madrid.
const NOW = new Date('2026-12-02T10:00:00Z');

// The four choices of ACC-1, as the settings sheet saves them all at once (D-ACCSYNC).
const DARK_AND_LARGE = {
  theme: 'dark',
  contrast: 'more',
  motion: 'reduce',
  textScale: 1.5,
} as const;
const LIGHT = { theme: 'light', contrast: 'system', motion: 'system', textScale: 1 } as const;

// `GET /me` (ADR-0011, G2 § 15): the account of the session as the web needs it.
describe('GetMyAccount', () => {
  it('gives the alias, the email state of the token, the zone, the answer of 17a and the next change of alias', async () => {
    const tables = fakeAccountSettingsStore({
      [ANA]: settingsOf('ana_cocina', {
        aliasChangedAt: new Date('2026-11-30T09:00:00Z'),
        onboardingAnswer: 'diario',
      }),
    });

    const account = await new GetMyAccount(
      tables.store,
      fixedClock(NOW),
      fakeAccountPhotos(),
    ).execute(signedIn(ANA, false));

    expect(account).toEqual({
      alias: 'ana_cocina',
      emailVerified: false,
      timeZone: 'Europe/Madrid',
      pendingTimeZone: null,
      onboardingAnswer: 'diario',
      // D-ALIASFREQ and D-ALIASFIRST: 30 local days after 30/11, the day of the last change.
      aliasChange: { allowed: false, firstAllowedOn: '2026-12-30' },
      // D-ACCSYNC: none until the first sign-in takes those of the device.
      accessibility: null,
      // D-AVATAR: until the person chooses another one.
      avatar: { kind: 'initial' },
    });
  });

  // D-ACCSYNCAPI: ACC-1 travels in `/me`, in the same read that the sign-in already makes.
  it('gives the choices of ACC-1 that the account keeps', async () => {
    const tables = fakeAccountSettingsStore({
      [ANA]: settingsOf('ana_cocina', { accessibility: DARK_AND_LARGE }),
    });

    const account = await new GetMyAccount(
      tables.store,
      fixedClock(NOW),
      fakeAccountPhotos(),
    ).execute(signedIn(ANA));

    expect(account.accessibility).toEqual(DARK_AND_LARGE);
  });

  // D-TZ: the new zone is in force from the first instant of its day, with nothing written then.
  it('shows a pending zone as pending until its day, and as the zone in force from then', async () => {
    const tables = fakeAccountSettingsStore({
      [ANA]: settingsOf('ana_cocina', {
        timeZone: {
          timeZone: 'Europe/Madrid',
          pending: { timeZone: 'America/Mexico_City', startsOn: '2026-12-03' },
        },
      }),
    });
    const at = (iso: string) =>
      new GetMyAccount(tables.store, fixedClock(new Date(iso)), fakeAccountPhotos()).execute(
        signedIn(ANA),
      );

    await expect(at('2026-12-02T22:59:59.999Z')).resolves.toMatchObject({
      timeZone: 'Europe/Madrid',
      pendingTimeZone: { timeZone: 'America/Mexico_City', startsOn: '2026-12-03' },
    });
    await expect(at('2026-12-02T23:00:00Z')).resolves.toMatchObject({
      timeZone: 'America/Mexico_City',
      pendingTimeZone: null,
    });
    expect(tables.steps).not.toContain('begin');
  });

  // ADR-0013 § 7: the 30 days count in the zone in force, which a pending change may have become.
  it('counts the next change of alias in the zone in force', async () => {
    const tables = fakeAccountSettingsStore({
      [ANA]: settingsOf('ana_cocina', {
        // 1/12 at 00:30 in Madrid, and still 30/11 in Mexico City.
        aliasChangedAt: new Date('2026-11-30T23:30:00Z'),
        timeZone: {
          timeZone: 'Europe/Madrid',
          pending: { timeZone: 'America/Mexico_City', startsOn: '2026-12-02' },
        },
      }),
    });

    const account = await new GetMyAccount(
      tables.store,
      fixedClock(NOW),
      fakeAccountPhotos(),
    ).execute(signedIn(ANA));

    expect(account.aliasChange).toEqual({ allowed: false, firstAllowedOn: '2026-12-30' });
  });

  it('gives only the account of the session', async () => {
    const tables = fakeAccountSettingsStore({
      [ANA]: settingsOf('ana_cocina'),
      [BEA]: settingsOf('bea_horno'),
    });
    const me = new GetMyAccount(tables.store, fixedClock(NOW), fakeAccountPhotos());

    await expect(me.execute(signedIn(BEA))).resolves.toMatchObject({ alias: 'bea_horno' });
    expect(tables.store.read).toHaveBeenCalledExactlyOnceWith(BEA);
  });

  // Deleted after the guard let the request through: as the guard would have answered.
  it('refuses an account whose row is gone', async () => {
    const me = new GetMyAccount(
      fakeAccountSettingsStore().store,
      fixedClock(NOW),
      fakeAccountPhotos(),
    );

    await expect(me.execute(signedIn(ANA))).rejects.toThrow(
      new CodedError(CODES.ACCOUNT_NOT_FOUND),
    );
  });
});

// `PATCH /me` (D-TZ, D-TZPICK, D-ONBOARDINGAJUSTES, D-ACCSYNCAPI): the zone, the answer of 17a and
// the choices of ACC-1, each on its own.
describe('UpdateMyAccount', () => {
  function start(accounts: Record<string, AccountSettings> = { [ANA]: settingsOf('ana_cocina') }) {
    const tables = fakeAccountSettingsStore(accounts);
    const photos = fakeAccountPhotos(tables.steps);
    return { tables, update: new UpdateMyAccount(tables.store, fixedClock(NOW), photos) };
  }

  it('schedules a new zone from the next local day, and keeps today in the zone in force', async () => {
    const { tables, update } = start();

    const account = await update.execute(signedIn(ANA), { timeZone: 'america/mexico_city' });

    const scheduled = {
      timeZone: 'Europe/Madrid',
      pending: { timeZone: 'America/Mexico_City', startsOn: '2026-12-03' },
    };
    expect(tables.account(ANA)?.timeZone).toEqual(scheduled);
    expect(account).toMatchObject({
      timeZone: scheduled.timeZone,
      pendingTimeZone: scheduled.pending,
    });
  });

  it('saves the answer of 17a, and leaves the zone as it was', async () => {
    const pending = { timeZone: 'America/Mexico_City', startsOn: '2026-12-03' };
    const { tables, update } = start({
      [ANA]: settingsOf('ana_cocina', { timeZone: { timeZone: 'Europe/Madrid', pending } }),
    });

    const account = await update.execute(signedIn(ANA), { onboardingAnswer: 'gusto' });

    expect(account).toMatchObject({ onboardingAnswer: 'gusto', pendingTimeZone: pending });
    expect(tables.account(ANA)).toMatchObject({
      onboardingAnswer: 'gusto',
      timeZone: { timeZone: 'Europe/Madrid', pending },
    });
  });

  // D-ACCSYNCAPI: the four choices travel whole, as the web saves them.
  it('saves the choices of ACC-1 whole, and leaves the zone and the answer of 17a as they were', async () => {
    const { tables, update } = start({
      [ANA]: settingsOf('ana_cocina', { onboardingAnswer: 'diario' }),
    });

    const account = await update.execute(signedIn(ANA), { accessibility: DARK_AND_LARGE });

    expect(account).toMatchObject({
      accessibility: DARK_AND_LARGE,
      onboardingAnswer: 'diario',
      timeZone: 'Europe/Madrid',
      pendingTimeZone: null,
    });
    expect(tables.account(ANA)).toEqual(
      settingsOf('ana_cocina', { onboardingAnswer: 'diario', accessibility: DARK_AND_LARGE }),
    );
    expect(tables.steps).toEqual(['begin', 'lock', 'update', 'commit']);
  });

  // D-ACCSYNC: the last change wins, and replaces the whole value.
  it('replaces the choices of ACC-1 that the account had', async () => {
    const { tables, update } = start({
      [ANA]: settingsOf('ana_cocina', { accessibility: DARK_AND_LARGE }),
    });

    const account = await update.execute(signedIn(ANA), { accessibility: LIGHT });

    expect(account.accessibility).toEqual(LIGHT);
    expect(tables.account(ANA)?.accessibility).toEqual(LIGHT);
  });

  it('changes the zone and the answer of 17a, and leaves the choices of ACC-1 as they were', async () => {
    const { tables, update } = start({
      [ANA]: settingsOf('ana_cocina', { accessibility: DARK_AND_LARGE }),
    });

    const account = await update.execute(signedIn(ANA), {
      timeZone: 'America/Mexico_City',
      onboardingAnswer: 'gusto',
    });

    expect(account.accessibility).toEqual(DARK_AND_LARGE);
    expect(tables.account(ANA)?.accessibility).toEqual(DARK_AND_LARGE);
  });

  it('changes all three at once, in one transaction that locks the row first', async () => {
    const { tables, update } = start();

    await update.execute(signedIn(ANA), {
      timeZone: 'America/Mexico_City',
      onboardingAnswer: 'diario',
      accessibility: LIGHT,
    });

    expect(tables.steps).toEqual(['begin', 'lock', 'update', 'commit']);
    expect(tables.account(ANA)).toMatchObject({
      onboardingAnswer: 'diario',
      timeZone: { pending: { timeZone: 'America/Mexico_City' } },
      accessibility: LIGHT,
    });
  });

  // An empty merge patch changes nothing (RFC 7396): the answer is the account as it is.
  it('with nothing to change, writes nothing and answers the account', async () => {
    const { tables, update } = start();

    await expect(update.execute(signedIn(ANA), {})).resolves.toMatchObject({
      alias: 'ana_cocina',
    });
    expect(tables.steps).toEqual(['read']);
  });

  // The rules of the domain need no connection, so they answer first, each with its own code.
  it('refuses a zone that is not IANA before it opens a transaction', async () => {
    const { tables, update } = start();

    await expect(
      update.execute(signedIn(ANA), {
        timeZone: '+01:00',
        onboardingAnswer: 'gusto',
        accessibility: LIGHT,
      }),
    ).rejects.toThrow(new CodedError(CODES.TIME_ZONE_INVALID));
    expect(tables.steps).toEqual([]);
  });

  it('changes only the account of the session', async () => {
    const { tables, update } = start({
      [ANA]: settingsOf('ana_cocina'),
      [BEA]: settingsOf('bea_horno'),
    });

    await update.execute(signedIn(ANA), { onboardingAnswer: 'gusto', accessibility: LIGHT });

    expect(tables.account(BEA)).toEqual(settingsOf('bea_horno'));
  });

  it('refuses an account whose row is gone, and writes nothing', async () => {
    const { tables, update } = start({});

    await expect(update.execute(signedIn(ANA), { onboardingAnswer: 'gusto' })).rejects.toThrow(
      new CodedError(CODES.ACCOUNT_NOT_FOUND),
    );
    expect(tables.steps).toEqual(['begin', 'lock', 'rollback']);
  });
});
