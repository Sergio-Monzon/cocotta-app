import { checkPassword } from '@cocotta/domain';

import type { Clock } from '../../../shared/clock/clock.js';
import { CodedError, codeOf } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';
import type { DemoAccountStore } from '../ports/demo-account-store.js';
import type { DemoIdentityUsers } from '../ports/demo-identity-users.js';
import type { PasswordSource } from '../ports/password-source.js';
import type { DemoAccounts, PrivateDemoAccount, ReadmeDemoAccount } from './demo-accounts.js';

export interface DemoAccountsRun {
  accounts: DemoAccounts;
  /**
   * Where the private passwords come from: `emulator`, the throwaway ones of the file, only on the
   * emulator; `random`, drawn here, anywhere else (D3).
   */
  passwords: 'emulator' | 'random';
  /** The aliases of the private accounts whose password the PO asked to reset. */
  resetPasswords: ReadonlySet<string>;
}

/**
 * What happened to each account, in the order of the file.
 *
 * - `created`: the account, its user, or both, were missing and now exist.
 * - `restored`: the README account, put back as the README publishes it (D2).
 * - `kept`: a private account that was already there, untouched, also its password.
 * - `password-reset`: a private account whose password the PO asked to reset.
 * - `alias-unavailable`: skipped, because its alias is taken or retired (ADR-0013).
 * - `failed`: Identity Platform, or the policy of a drawn password, refused, with that code.
 *
 * `password` is there only when this run drew it: the only time anyone sees it.
 */
export type DemoAccountResult =
  | { result: 'created' | 'password-reset'; password?: string }
  | { result: 'restored' | 'kept' | 'alias-unavailable' }
  | { result: 'failed'; code: string };

export type DemoAccountOutcome = { alias: string; email: string } & DemoAccountResult;

type Account = ReadmeDemoAccount | PrivateDemoAccount;

/** A password from the source that breaks the policy is drawn again, up to this many times. */
const MAX_DRAWS = 10;

/**
 * The demo accounts of the script of T9, which runs on every `docker compose up` and whenever the
 * PO runs it against the public demo. Running it again changes nothing that should stay:
 *
 * 1. **The row:** if the account has none, and the key of its alias is free, the key and the row are
 *    written in one transaction, in the zone of the file (D-TZ). If the key is taken, as after the
 *    account was deleted, the account is reported and skipped: its alias never comes back
 *    (ADR-0013). The README row is restored every time (D2).
 * 2. **The user** in Identity Platform, with the uid of the row and its email already verified:
 *    - the README account is always set back to its email and the password that the README
 *      publishes, verified and enabled, and its sessions end (D2);
 *    - a private account that is missing gets a password: the throwaway one of the file on the
 *      emulator, or a drawn one anywhere else, which comes back once in the outcome; one that exists
 *      keeps its password, unless the PO asked to reset it (D3).
 *
 * A refusal with a code fails only its account, and the others go on. An error without a code is a
 * bug, and stops the run.
 */
export class SetUpDemoAccounts {
  constructor(
    private readonly store: DemoAccountStore,
    private readonly users: DemoIdentityUsers,
    private readonly passwords: PasswordSource,
    private readonly clock: Clock,
  ) {}

  async execute(run: DemoAccountsRun): Promise<DemoAccountOutcome[]> {
    const outcomes: DemoAccountOutcome[] = [];
    for (const account of [run.accounts.readme, ...run.accounts.private]) {
      const named = { alias: account.alias, email: account.email };
      try {
        outcomes.push({ ...named, ...(await this.setUp(account, run)) });
      } catch (error) {
        const code = codeOf(error);
        if (code === undefined) throw error;
        outcomes.push({ ...named, result: 'failed', code });
      }
    }
    return outcomes;
  }

  private async setUp(account: Account, run: DemoAccountsRun): Promise<DemoAccountResult> {
    const readme = 'password' in account;
    const { timeZone } = run.accounts;
    const row = await this.store.find(account.id, account.aliasKey);
    if (row === 'alias-unavailable') return { result: 'alias-unavailable' };
    if (row === 'absent') {
      const inserted = await this.store.insert({
        id: account.id,
        alias: account.alias,
        aliasKey: account.aliasKey,
        timeZone,
        aliasChangedAt: this.clock.now(),
        protected: readme,
      });
      if (!inserted) return { result: 'alias-unavailable' };
    } else if (readme) {
      await this.store.restore(account.id, timeZone);
    }

    return 'password' in account
      ? this.restoreReadmeUser(account, row === 'absent')
      : this.setUpPrivateUser(account, run);
  }

  private async restoreReadmeUser(
    account: ReadmeDemoAccount,
    rowCreated: boolean,
  ): Promise<DemoAccountResult> {
    const user = { uid: account.id, email: account.email, password: account.password };
    const exists = await this.users.exists(account.id);
    if (exists) await this.users.restore(user);
    else await this.users.create(user);
    await this.users.revokeSessions(account.id);
    return { result: rowCreated || !exists ? 'created' : 'restored' };
  }

  private async setUpPrivateUser(
    account: PrivateDemoAccount,
    run: DemoAccountsRun,
  ): Promise<DemoAccountResult> {
    const exists = await this.users.exists(account.id);
    const reset = run.resetPasswords.has(account.alias);
    if (exists && !reset) return { result: 'kept' };

    const drawn = run.passwords === 'random' ? this.draw(account) : undefined;
    const password = drawn ?? account.emulatorPassword;
    if (exists) {
      await this.users.setPassword(account.id, password);
      await this.users.revokeSessions(account.id);
    } else {
      await this.users.create({ uid: account.id, email: account.email, password });
    }
    const result = exists ? 'password-reset' : 'created';
    return drawn === undefined ? { result } : { result, password: drawn };
  }

  /** A drawn password that keeps the policy, with this account as its context (D-PASSWORDWORDS). */
  private draw(account: PrivateDemoAccount): string {
    for (let draws = 0; draws < MAX_DRAWS; draws += 1) {
      const password = this.passwords.next();
      if (checkPassword(password, { alias: account.alias, email: account.email }).ok) {
        return password;
      }
    }
    throw new CodedError(CODES.DEMO_PASSWORD_NOT_DRAWN);
  }
}
