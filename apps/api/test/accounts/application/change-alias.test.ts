import { describe, expect, it } from 'vitest';

import type { AccountSettings } from '../../../src/accounts/application/ports/account-settings-store.js';
import { ChangeAlias } from '../../../src/accounts/application/use-cases/change-alias.js';
import type { SignedInAccount } from '../../../src/shared/auth/signed-in-account.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import {
  fakeAccountPhotos,
  fakeAccountSettingsStore,
  keyOf,
  settingsOf,
} from '../../support/account-settings-fakes.js';
import { fixedClock } from '../../support/sign-up-fakes.js';

const ANA = '6f1c1f0e-8a2b-4c1e-9d7a-0a5e3c1b2d4f';
const BEA = '0b9d2c4e-1f3a-4d5b-8c6e-7a9f0e1d2c3b';

const ANA_SESSION: SignedInAccount = {
  id: ANA,
  emailVerified: true,
  signedInAt: new Date('2026-12-30T22:00:00Z'),
};

// The last change of Ana: 1/12 at 00:30 in Madrid, and still 30/11 in UTC. With D-ALIASFREQ and
// D-ALIASFIRST, the first local day of the next change is 31/12, from 00:00 in Madrid.
const CHANGED_AT = new Date('2026-11-30T23:30:00Z');
const LAST_INSTANT_BEFORE = new Date('2026-12-30T22:59:59.999Z');
const FIRST_INSTANT = new Date('2026-12-30T23:00:00Z');

function start(
  now: Date,
  {
    accounts = {
      [ANA]: settingsOf('marta_cocina', { aliasChangedAt: CHANGED_AT }),
      [BEA]: settingsOf('bea_horno'),
    },
    retired = [],
  }: { accounts?: Record<string, AccountSettings>; retired?: string[] } = {},
) {
  const tables = fakeAccountSettingsStore(accounts, [], { retired });
  return {
    tables,
    changeAlias: new ChangeAlias(tables.store, fixedClock(now), fakeAccountPhotos()),
  };
}

// `PATCH /me/alias` (ADR-0013 § 7, D-ALIASCHANGE, D-ALIASFREQ, D-ALIASFIRST).
describe('ChangeAlias', () => {
  it('keeps the new key, points the account to it, and starts the 30 days again', async () => {
    const { tables, changeAlias } = start(FIRST_INSTANT);

    const account = await changeAlias.execute(ANA_SESSION, 'Ana.Cocina');

    expect(account).toMatchObject({
      alias: 'ana.cocina',
      aliasChange: { allowed: false, firstAllowedOn: '2027-01-30' },
    });
    expect(tables.account(ANA)).toMatchObject({
      alias: 'ana.cocina',
      aliasChangedAt: FIRST_INSTANT,
    });
    expect(tables.steps).toEqual(['begin', 'lock', 'reserve', 'update', 'commit']);
  });

  // D-ALIASCHANGE: the old alias is retired, never freed.
  it('leaves the old key in the table, so that nobody can take that alias again', async () => {
    const { tables, changeAlias } = start(FIRST_INSTANT);

    await changeAlias.execute(ANA_SESSION, 'ana.cocina');

    expect(tables.aliasKeys()).toEqual(
      expect.arrayContaining([keyOf('marta_cocina'), keyOf('ana.cocina')]),
    );
  });

  // ADR-0013 § 7: local days, in the zone in force, not 720 hours and not UTC.
  describe('the 30 days', () => {
    it('refuses a change until the last instant of the day before, with its own code', async () => {
      const { tables, changeAlias } = start(LAST_INSTANT_BEFORE);

      await expect(changeAlias.execute(ANA_SESSION, 'ana.cocina')).rejects.toThrow(
        new CodedError(CODES.ALIAS_CHANGE_TOO_SOON),
      );
      expect(tables.steps).toEqual(['begin', 'lock', 'rollback']);
      expect(tables.account(ANA)?.alias).toBe('marta_cocina');
    });

    it('counts them in the zone in force, which a pending change may have become', async () => {
      // From 1/12 in Mexico City: the last change, 30/11 there, opens the next one on 30/12.
      const inMexico = settingsOf('marta_cocina', {
        aliasChangedAt: CHANGED_AT,
        timeZone: {
          timeZone: 'Europe/Madrid',
          pending: { timeZone: 'America/Mexico_City', startsOn: '2026-12-01' },
        },
      });
      // 30/12 at 00:00 in Mexico City.
      const { changeAlias } = start(new Date('2026-12-30T06:00:00Z'), {
        accounts: { [ANA]: inMexico },
      });

      await expect(changeAlias.execute(ANA_SESSION, 'ana.cocina')).resolves.toMatchObject({
        alias: 'ana.cocina',
      });
    });
  });

  it.each([
    ['an alias in use', 'bea_horno'],
    ['an alias in use, in capitals', 'Bea_Horno'],
    ['a retired one', 'old_alias'],
    ['one confusable with a retired one', 'o1d_alias'],
  ])('refuses %s as not available, and changes nothing', async (_name, written) => {
    const { tables, changeAlias } = start(FIRST_INSTANT, { retired: [keyOf('old_alias')] });

    await expect(changeAlias.execute(ANA_SESSION, written)).rejects.toThrow(
      new CodedError(CODES.ALIAS_UNAVAILABLE),
    );
    expect(tables.account(ANA)?.alias).toBe('marta_cocina');
    expect(tables.steps.at(-1)).toBe('rollback');
  });

  it('refuses an alias confusable with one in use', async () => {
    const { changeAlias } = start(FIRST_INSTANT, {
      accounts: {
        [ANA]: settingsOf('ana_cocina', { aliasChangedAt: CHANGED_AT }),
        [BEA]: settingsOf('marta'),
      },
    });

    await expect(changeAlias.execute(ANA_SESSION, 'rnarta')).rejects.toThrow(
      new CodedError(CODES.ALIAS_UNAVAILABLE),
    );
  });

  // A resend after a lost answer must not fail: asking for the alias it already has is no change.
  describe('the alias that the account already has', () => {
    it.each([
      ['as stored', 'marta_cocina'],
      ['in capitals', 'Marta_Cocina'],
    ])('changes nothing, written %s, even within the 30 days', async (_name, written) => {
      const { tables, changeAlias } = start(LAST_INSTANT_BEFORE);

      const account = await changeAlias.execute(ANA_SESSION, written);

      expect(account).toMatchObject({
        alias: 'marta_cocina',
        aliasChange: { allowed: false, firstAllowedOn: '2026-12-31' },
      });
      expect(tables.steps).toEqual(['begin', 'lock', 'commit']);
      expect(tables.account(ANA)?.aliasChangedAt).toEqual(CHANGED_AT);
    });

    // Its key is the account's own, and a key that exists is not available (ADR-0013 § 2, rule 5).
    it('refuses a form that is confusable with it as not available', async () => {
      const { tables, changeAlias } = start(FIRST_INSTANT);

      await expect(changeAlias.execute(ANA_SESSION, 'rnarta_cocina')).rejects.toThrow(
        new CodedError(CODES.ALIAS_UNAVAILABLE),
      );
      expect(tables.account(ANA)?.alias).toBe('marta_cocina');
    });
  });

  // Each rule of the domain, with its own code, before anything is touched (ADR-0013 § 2).
  it.each([
    ['ab', CODES.ALIAS_TOO_SHORT],
    ['a'.repeat(25), CODES.ALIAS_TOO_LONG],
    ['ana cocina', CODES.ALIAS_INVALID_CHARACTERS],
    ['ana..cocina', CODES.ALIAS_MISPLACED_DOT],
    ['soporte', CODES.ALIAS_RESERVED],
    ['fan_de_c0cotta', CODES.ALIAS_RESERVED],
  ])('refuses «%s» with %s, before it opens a transaction', async (written, code) => {
    const { tables, changeAlias } = start(FIRST_INSTANT);

    await expect(changeAlias.execute(ANA_SESSION, written)).rejects.toThrow(new CodedError(code));
    expect(tables.steps).toEqual([]);
  });

  it('changes only the account of the session', async () => {
    const { tables, changeAlias } = start(FIRST_INSTANT);

    await changeAlias.execute(ANA_SESSION, 'ana.cocina');

    expect(tables.account(BEA)).toEqual(settingsOf('bea_horno'));
  });

  it('refuses an account whose row is gone, and keeps no key', async () => {
    const { tables, changeAlias } = start(FIRST_INSTANT, { accounts: {} });

    await expect(changeAlias.execute(ANA_SESSION, 'ana.cocina')).rejects.toThrow(
      new CodedError(CODES.ACCOUNT_NOT_FOUND),
    );
    expect(tables.aliasKeys()).toEqual([]);
  });

  // D-READMEALIAS: anyone holds the password of the README account, and a change would retire its
  // alias for good, so nobody may change it.
  describe('the README account', () => {
    const readme = { [ANA]: settingsOf('demo', { aliasChangedAt: CHANGED_AT, protected: true }) };

    it('refuses a change with its own code once the row is locked, and keeps no key', async () => {
      const { tables, changeAlias } = start(FIRST_INSTANT, { accounts: readme });

      await expect(changeAlias.execute(ANA_SESSION, 'ana.cocina')).rejects.toThrow(
        new CodedError(CODES.ACCOUNT_PROTECTED),
      );
      expect(tables.steps).toEqual(['begin', 'lock', 'rollback']);
      expect(tables.account(ANA)).toEqual(readme[ANA]);
      expect(tables.aliasKeys()).not.toContain(keyOf('ana.cocina'));
    });

    it('refuses even the alias it already has: the account says no before anything else', async () => {
      const { changeAlias } = start(FIRST_INSTANT, { accounts: readme });

      await expect(changeAlias.execute(ANA_SESSION, 'DEMO')).rejects.toThrow(
        new CodedError(CODES.ACCOUNT_PROTECTED),
      );
    });

    it('refuses within the 30 days with the same code, which the web can explain', async () => {
      const { changeAlias } = start(LAST_INSTANT_BEFORE, { accounts: readme });

      await expect(changeAlias.execute(ANA_SESSION, 'ana.cocina')).rejects.toThrow(
        new CodedError(CODES.ACCOUNT_PROTECTED),
      );
    });

    it('still answers a broken rule of the alias first, without touching the row', async () => {
      const { tables, changeAlias } = start(FIRST_INSTANT, { accounts: readme });

      await expect(changeAlias.execute(ANA_SESSION, 'an')).rejects.toThrow(
        new CodedError(CODES.ALIAS_TOO_SHORT),
      );
      expect(tables.steps).toEqual([]);
    });
  });
});
