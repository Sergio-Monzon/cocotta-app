import { describe, expect, it } from 'vitest';

import type {
  DemoAccountRow,
  DemoAccountStore,
  NewDemoAccount,
} from '../../../src/accounts/application/ports/demo-account-store.js';
import type {
  DemoIdentityUsers,
  DemoUser,
} from '../../../src/accounts/application/ports/demo-identity-users.js';
import type { PasswordSource } from '../../../src/accounts/application/ports/password-source.js';
import {
  type DemoAccounts,
  parseDemoAccounts,
} from '../../../src/accounts/application/use-cases/demo-accounts.js';
import {
  type DemoAccountsRun,
  SetUpDemoAccounts,
} from '../../../src/accounts/application/use-cases/set-up-demo-accounts.js';
import { CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';

const NOW = new Date('2026-12-02T10:00:00.000Z');
const README_ID = '7e1fe35c-b4e8-4d1c-b324-4f369157e671';
const UNO_ID = '16a3b154-d07c-4992-9119-75304af80f93';
const DOS_ID = '0056e391-fad9-4065-ab9a-e3860316f9f2';
const README_PASSWORD = 'tomate azul lunes cuchara';
const UNO_LOCAL = 'primera cuenta del emulador local';
const DOS_LOCAL = 'segunda cuenta del emulador local';
// What the fake source draws: plainly made up, and never written after a word like «password», so
// that gitleaks does not take them for secrets.
const DRAWN_ONE = 'Drawn1-Fake-Password-A';
const DRAWN_TWO = 'Drawn2-Fake-Password-B';
const DRAWN_THREE = 'Drawn3-Fake-Password-C';
const DRAWN_FOUR = 'Drawn4-Fake-Password-D';

function demoAccounts(): DemoAccounts {
  const result = parseDemoAccounts({
    timeZone: 'Europe/Madrid',
    readme: { id: README_ID, alias: 'demo', email: 'demo@example.com', password: README_PASSWORD },
    private: [
      {
        id: UNO_ID,
        alias: 'pruebas_uno',
        email: 'pruebas.uno@example.com',
        emulatorPassword: UNO_LOCAL,
      },
      {
        id: DOS_ID,
        alias: 'pruebas_dos',
        email: 'pruebas.dos@example.com',
        emulatorPassword: DOS_LOCAL,
      },
    ],
  });
  if (!result.ok) throw new Error(result.problems.join('\n'));
  return result.accounts;
}

interface StoredRow extends NewDemoAccount {
  restoredTo?: string;
}

/** The tables, as far as the use case sees them: the rows by id, and the keys ever taken. */
function fakeStore() {
  const rows = new Map<string, StoredRow>();
  const keys = new Set<string>();
  const restored: string[] = [];
  let refuseInserts = false;
  const store: DemoAccountStore = {
    find: (id, aliasKey): Promise<DemoAccountRow> =>
      Promise.resolve(
        rows.has(id) ? 'present' : keys.has(aliasKey) ? 'alias-unavailable' : 'absent',
      ),
    insert: (account) => {
      if (refuseInserts || keys.has(account.aliasKey)) return Promise.resolve(false);
      keys.add(account.aliasKey);
      rows.set(account.id, { ...account });
      return Promise.resolve(true);
    },
    restore: (id, timeZone) => {
      restored.push(id);
      const row = rows.get(id);
      if (row) row.restoredTo = timeZone;
      return Promise.resolve();
    },
  };
  return {
    store,
    rows,
    keys,
    restored,
    refuseInserts: () => {
      refuseInserts = true;
    },
  };
}

interface FakeUser extends DemoUser {
  emailVerified: boolean;
  disabled: boolean;
}

/** The users of Identity Platform, as far as the use case sees them. */
function fakeUsers() {
  const users = new Map<string, FakeUser>();
  const revoked: string[] = [];
  const calls: string[] = [];
  const failures = new Map<string, CodedError>();
  const failFor = (uid: string) => {
    const failure = failures.get(uid);
    if (failure) throw failure;
  };
  const identity: DemoIdentityUsers = {
    exists: (uid) => Promise.resolve(users.has(uid)),
    create: (user) => {
      calls.push(`create ${user.uid}`);
      failFor(user.uid);
      users.set(user.uid, { ...user, emailVerified: true, disabled: false });
      return Promise.resolve();
    },
    restore: (user) => {
      calls.push(`restore ${user.uid}`);
      users.set(user.uid, { ...user, emailVerified: true, disabled: false });
      return Promise.resolve();
    },
    setPassword: (uid, password) => {
      calls.push(`setPassword ${uid}`);
      const user = users.get(uid);
      if (user) user.password = password;
      return Promise.resolve();
    },
    revokeSessions: (uid) => {
      revoked.push(uid);
      return Promise.resolve();
    },
  };
  return { identity, users, revoked, calls, failures };
}

/** Passwords drawn in order from `drawn`, then `drawn-<n>` once the list runs out. */
function passwordsFrom(...drawn: string[]): PasswordSource & { given: number } {
  const source = {
    given: 0,
    next: () => {
      source.given += 1;
      return drawn[source.given - 1] ?? `Xq7-drawn-password-${String(source.given)}`;
    },
  };
  return source;
}

function setUp(
  { store }: ReturnType<typeof fakeStore>,
  { identity }: ReturnType<typeof fakeUsers>,
  passwords: PasswordSource = passwordsFrom(),
) {
  return new SetUpDemoAccounts(store, identity, passwords, { now: () => NOW });
}

function run(changes: Partial<DemoAccountsRun> = {}): DemoAccountsRun {
  return { accounts: demoAccounts(), passwords: 'emulator', resetPasswords: new Set(), ...changes };
}

describe('Setting up the demo accounts, the first time (T9, D3)', () => {
  it('creates the three rows in Europe/Madrid, and only the README one is protected (D-DELETE)', async () => {
    const tables = fakeStore();

    await setUp(tables, fakeUsers()).execute(run());

    expect([...tables.rows.values()]).toEqual([
      {
        id: README_ID,
        alias: 'demo',
        aliasKey: 'derno',
        timeZone: 'Europe/Madrid',
        aliasChangedAt: NOW,
        protected: true,
      },
      {
        id: UNO_ID,
        alias: 'pruebas_uno',
        aliasKey: 'pruebas_uno',
        timeZone: 'Europe/Madrid',
        aliasChangedAt: NOW,
        protected: false,
      },
      {
        id: DOS_ID,
        alias: 'pruebas_dos',
        aliasKey: 'pruebas_dos',
        timeZone: 'Europe/Madrid',
        aliasChangedAt: NOW,
        protected: false,
      },
    ]);
  });

  it('creates each user with its uid and its email already verified, as no fictitious email can be', async () => {
    const users = fakeUsers();

    await setUp(fakeStore(), users).execute(run());

    expect([...users.users.values()]).toEqual([
      {
        uid: README_ID,
        email: 'demo@example.com',
        password: README_PASSWORD,
        emailVerified: true,
        disabled: false,
      },
      {
        uid: UNO_ID,
        email: 'pruebas.uno@example.com',
        password: UNO_LOCAL,
        emailVerified: true,
        disabled: false,
      },
      {
        uid: DOS_ID,
        email: 'pruebas.dos@example.com',
        password: DOS_LOCAL,
        emailVerified: true,
        disabled: false,
      },
    ]);
  });

  it('says what it did, with no password when they all come from the file', async () => {
    const outcomes = await setUp(fakeStore(), fakeUsers()).execute(run());

    expect(outcomes).toEqual([
      { alias: 'demo', email: 'demo@example.com', result: 'created' },
      { alias: 'pruebas_uno', email: 'pruebas.uno@example.com', result: 'created' },
      { alias: 'pruebas_dos', email: 'pruebas.dos@example.com', result: 'created' },
    ]);
  });

  it('outside the emulator, draws a password for each private account and never uses the local one', async () => {
    const users = fakeUsers();
    const passwords = passwordsFrom(DRAWN_ONE, DRAWN_TWO);

    const outcomes = await setUp(fakeStore(), users, passwords).execute(
      run({ passwords: 'random' }),
    );

    expect(users.users.get(UNO_ID)?.password).toBe(DRAWN_ONE);
    expect(users.users.get(DOS_ID)?.password).toBe(DRAWN_TWO);
    expect(outcomes.slice(1)).toEqual([
      {
        alias: 'pruebas_uno',
        email: 'pruebas.uno@example.com',
        result: 'created',
        password: DRAWN_ONE,
      },
      {
        alias: 'pruebas_dos',
        email: 'pruebas.dos@example.com',
        result: 'created',
        password: DRAWN_TWO,
      },
    ]);
    expect(users.users.get(README_ID)?.password).toBe(README_PASSWORD);
    expect(outcomes[0]).toEqual({ alias: 'demo', email: 'demo@example.com', result: 'created' });
  });

  it('draws again a password that breaks the policy, as one holding the alias (D-PASSWORDWORDS)', async () => {
    const users = fakeUsers();
    const passwords = passwordsFrom('AAApruebas_unoAAAAAAA', DRAWN_ONE);

    await setUp(fakeStore(), users, passwords).execute(
      run({
        passwords: 'random',
        accounts: { ...demoAccounts(), private: demoAccounts().private.slice(0, 1) },
      }),
    );

    expect(users.users.get(UNO_ID)?.password).toBe(DRAWN_ONE);
    expect(passwords.given).toBe(2);
  });

  it('gives up after ten draws that break the policy, and creates nothing for that account', async () => {
    const users = fakeUsers();
    const passwords: PasswordSource = { next: () => 'cocotta-cocotta-cocotta' };

    const outcomes = await setUp(fakeStore(), users, passwords).execute(
      run({ passwords: 'random' }),
    );

    expect(outcomes[1]).toEqual({
      alias: 'pruebas_uno',
      email: 'pruebas.uno@example.com',
      result: 'failed',
      code: CODES.DEMO_PASSWORD_NOT_DRAWN,
    });
    expect(users.users.has(UNO_ID)).toBe(false);
  });
});

describe('Setting up the demo accounts again (T9, D2 and D3)', () => {
  async function afterFirstRun(passwords: DemoAccountsRun['passwords'] = 'emulator') {
    const tables = fakeStore();
    const users = fakeUsers();
    await setUp(tables, users).execute(run({ passwords }));
    users.calls.length = 0;
    users.revoked.length = 0;
    return { tables, users };
  }

  it('restores the README account: its row and its user, and ends its sessions (D2)', async () => {
    const { tables, users } = await afterFirstRun();
    users.users.set(README_ID, {
      uid: README_ID,
      email: 'someone-else@example.org',
      password: 'a password a visitor chose',
      emailVerified: false,
      disabled: true,
    });

    const outcomes = await setUp(tables, users).execute(run());

    expect(tables.restored).toEqual([README_ID]);
    expect(tables.rows.get(README_ID)?.restoredTo).toBe('Europe/Madrid');
    expect(users.users.get(README_ID)).toEqual({
      uid: README_ID,
      email: 'demo@example.com',
      password: README_PASSWORD,
      emailVerified: true,
      disabled: false,
    });
    expect(users.revoked).toEqual([README_ID]);
    expect(outcomes[0]).toEqual({ alias: 'demo', email: 'demo@example.com', result: 'restored' });
  });

  it('keeps each private account as it is, and never gives it a new password silently (D3)', async () => {
    const { tables, users } = await afterFirstRun('random');
    const before = users.users.get(UNO_ID)?.password;
    const passwords = passwordsFrom();

    const outcomes = await setUp(tables, users, passwords).execute(run({ passwords: 'random' }));

    expect(users.users.get(UNO_ID)?.password).toBe(before);
    expect(users.calls).toEqual([`restore ${README_ID}`]);
    expect(passwords.given).toBe(0);
    expect(outcomes.slice(1)).toEqual([
      { alias: 'pruebas_uno', email: 'pruebas.uno@example.com', result: 'kept' },
      { alias: 'pruebas_dos', email: 'pruebas.dos@example.com', result: 'kept' },
    ]);
    expect(tables.restored).toEqual([README_ID]);
  });

  it('adds no row and takes no key the second time', async () => {
    const { tables, users } = await afterFirstRun();
    const keys = [...tables.keys];

    await setUp(tables, users).execute(run());

    expect(tables.rows.size).toBe(3);
    expect([...tables.keys]).toEqual(keys);
  });

  it('draws a new password only for the account named to reset, and ends its sessions', async () => {
    const { tables, users } = await afterFirstRun('random');
    const passwords = passwordsFrom(DRAWN_THREE);

    const outcomes = await setUp(tables, users, passwords).execute(
      run({ passwords: 'random', resetPasswords: new Set(['pruebas_dos']) }),
    );

    expect(users.users.get(DOS_ID)?.password).toBe(DRAWN_THREE);
    expect(users.revoked).toEqual([README_ID, DOS_ID]);
    expect(outcomes[2]).toEqual({
      alias: 'pruebas_dos',
      email: 'pruebas.dos@example.com',
      result: 'password-reset',
      password: DRAWN_THREE,
    });
    expect(outcomes[1]?.result).toBe('kept');
  });

  it('on the emulator, a reset sets the local password back, and shows none', async () => {
    const { tables, users } = await afterFirstRun();
    const user = users.users.get(UNO_ID);
    if (user) user.password = 'changed while testing by hand';

    const outcomes = await setUp(tables, users).execute(
      run({ resetPasswords: new Set(['pruebas_uno']) }),
    );

    expect(users.users.get(UNO_ID)?.password).toBe(UNO_LOCAL);
    expect(outcomes[1]).toEqual({
      alias: 'pruebas_uno',
      email: 'pruebas.uno@example.com',
      result: 'password-reset',
    });
  });

  it('creates again a user that is missing from Identity Platform, with its row kept', async () => {
    const { tables, users } = await afterFirstRun('random');
    users.users.delete(UNO_ID);

    const outcomes = await setUp(tables, users, passwordsFrom(DRAWN_FOUR)).execute(
      run({ passwords: 'random' }),
    );

    expect(users.users.get(UNO_ID)?.password).toBe(DRAWN_FOUR);
    expect(outcomes[1]).toMatchObject({ result: 'created', password: DRAWN_FOUR });
    expect(tables.rows.size).toBe(3);
  });

  it('reports and skips a deleted account, because its alias is retired for good (ADR-0013)', async () => {
    const { tables, users } = await afterFirstRun();
    tables.rows.delete(DOS_ID);
    users.users.delete(DOS_ID);

    const outcomes = await setUp(tables, users).execute(run());

    expect(outcomes[2]).toEqual({
      alias: 'pruebas_dos',
      email: 'pruebas.dos@example.com',
      result: 'alias-unavailable',
    });
    expect(tables.rows.has(DOS_ID)).toBe(false);
    expect(users.users.has(DOS_ID)).toBe(false);
    expect(users.calls).not.toContain(`create ${DOS_ID}`);
  });
});

describe('Setting up the demo accounts when something is in the way (T9)', () => {
  it('skips an account whose key another transaction took first', async () => {
    const tables = fakeStore();
    tables.refuseInserts();
    const users = fakeUsers();

    const outcomes = await setUp(tables, users).execute(run());

    expect(outcomes.map(({ result }) => result)).toEqual([
      'alias-unavailable',
      'alias-unavailable',
      'alias-unavailable',
    ]);
    expect(users.users.size).toBe(0);
  });

  it('reports the code of a refusal of Identity Platform, and goes on with the other accounts', async () => {
    const users = fakeUsers();
    users.failures.set(UNO_ID, new CodedError(CODES.IDENTITY_EMAIL_EXISTS));

    const outcomes = await setUp(fakeStore(), users).execute(run());

    expect(outcomes.map(({ result }) => result)).toEqual(['created', 'failed', 'created']);
    expect(outcomes[1]).toMatchObject({ code: CODES.IDENTITY_EMAIL_EXISTS });
  });

  it('lets an error without a code through, because that is a bug and not a refusal', async () => {
    const users = fakeUsers();
    users.identity.create = () => Promise.reject(new TypeError('a bug'));

    await expect(setUp(fakeStore(), users).execute(run())).rejects.toThrow('a bug');
  });
});
