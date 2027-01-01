import { applicationDefault, deleteApp, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

import {
  type CommandOutput,
  type Environment,
  messageOf,
} from '../../../shared/cli/command-output.js';
import { type Clock, systemClock } from '../../../shared/clock/clock.js';
import { createDatabase } from '../../../shared/database/database.js';
import { parseDatabaseUrl } from '../../../shared/database/database-url.js';
import { codeOf } from '../../../shared/errors/coded-error.js';
import {
  type DemoAccountOutcome,
  SetUpDemoAccounts,
} from '../../application/use-cases/set-up-demo-accounts.js';
import { nodeRandomPasswords } from '../crypto/node-crypto.js';
import { FirebaseDemoUsers } from '../identity/firebase-demo-users.js';
import { type IdentitySettings, readIdentitySettings } from '../identity/identity-settings.js';
import { KyselyDemoAccountStore } from '../persistence/kysely-demo-account-store.js';
import { DEMO_ACCOUNTS_FILE, readDemoAccountsFile } from './demo-accounts-file.js';

const USAGE =
  'Usage: DATABASE_URL=<connection string> FIREBASE_PROJECT_ID=<project> ' +
  'demo:accounts <folder> [--reset-password <alias>]...';

const RESET = '--reset-password';

/** Its own name: the API's app is another, and both could live in one process of the tests. */
const FIREBASE_APP_NAME = 'cocotta-demo-accounts';

/** The folder of the demo seeds, and the private accounts whose password to reset. */
function parseArguments(args: readonly string[]): { folder: string; reset: string[] } | undefined {
  const [folder, ...rest] = args;
  if (folder === undefined || folder.startsWith('--')) return undefined;
  const reset: string[] = [];
  for (let index = 0; index < rest.length; index += 2) {
    const alias = rest[index + 1];
    if (rest[index] !== RESET || alias === undefined) return undefined;
    reset.push(alias);
  }
  return { folder, reset };
}

/** One line for each account. A password appears only when this run drew it: once, and here. */
function describe({ alias, email, ...outcome }: DemoAccountOutcome, readmeAlias: string): string {
  const account = `${alias} <${email}>`;
  const fromFile =
    alias === readmeAlias
      ? 'the password that the README publishes'
      : `its password for the emulator, from ${DEMO_ACCOUNTS_FILE}`;
  switch (outcome.result) {
    case 'created':
      return outcome.password === undefined
        ? `${account}: created, verified, with ${fromFile}.`
        : `${account}: created, verified. Its password, shown only this once, for a password ` +
            `manager: ${outcome.password}`;
    case 'restored':
      return (
        `${account}: restored as the README publishes it: its email and password, verified and ` +
        'enabled, in its zone, with no answer of 17a and with no marks. Its sessions have ended.'
      );
    case 'kept':
      return `${account}: already there, and its password is unchanged (${RESET} ${alias} sets a new one).`;
    case 'password-reset':
      return outcome.password === undefined
        ? `${account}: password set back to ${fromFile}. Its sessions have ended.`
        : `${account}: new password, shown only this once, for a password manager: ` +
            `${outcome.password}. Its sessions have ended.`;
    case 'alias-unavailable':
      return (
        `${account}: skipped. Its alias is taken or retired, as after the account was deleted, ` +
        'and no account can have it again (ADR-0013).'
      );
    case 'failed':
      return `${account}: failed with ${outcome.code}.`;
  }
}

/**
 * The command line behind `npm run demo:accounts`: Compose runs it on every `up`, against the
 * emulator, and the PO against the public demo (T9). It sets up the README account and the private
 * ones of `<folder>/accounts.json`, and running it again restores the README account (D2) and leaves
 * the private ones as they are (D3). With `FIREBASE_AUTH_EMULATOR_HOST`, the private passwords are the
 * throwaway ones of the file; without it, each new one is drawn and printed once. It never prints
 * `DATABASE_URL`, nor a password that the file holds. Returns the exit code.
 */
export async function runDemoAccountsCommand(
  args: readonly string[],
  env: Environment,
  output: CommandOutput = console,
  clock: Clock = systemClock,
): Promise<number> {
  const parsed = parseArguments(args);
  if (parsed === undefined) {
    output.error(USAGE);
    return 1;
  }
  let connectionString: string;
  let identity: IdentitySettings;
  try {
    connectionString = parseDatabaseUrl(env.DATABASE_URL);
  } catch (error) {
    output.error(`${USAGE} (${String(codeOf(error))}).`);
    return 1;
  }
  try {
    // Also refuses the emulator in Cloud Run or with a project that is not a `demo-` one.
    identity = readIdentitySettings(env);
  } catch (error) {
    output.error(messageOf(error));
    return 1;
  }

  const file = await readDemoAccountsFile(parsed.folder);
  if (!file.ok) {
    output.error(
      [`Nothing was set up: ${DEMO_ACCOUNTS_FILE} has problems.`, ...file.problems].join('\n  '),
    );
    return 1;
  }
  const privateAliases = new Set(file.accounts.private.map(({ alias }) => alias));
  const unknown = parsed.reset.find((alias) => !privateAliases.has(alias));
  if (unknown !== undefined) {
    output.error(
      `${unknown} is not a private demo account of ${DEMO_ACCOUNTS_FILE}. The README account ` +
        'needs no reset: every run restores it.',
    );
    return 1;
  }

  const passwords = env.FIREBASE_AUTH_EMULATOR_HOST === undefined ? 'random' : 'emulator';
  const db = createDatabase(connectionString);
  // In Compose, the emulator; anywhere else, the credentials of whoever runs it (T14).
  const app = initializeApp(
    { credential: applicationDefault(), projectId: identity.projectId },
    FIREBASE_APP_NAME,
  );
  try {
    const outcomes = await new SetUpDemoAccounts(
      new KyselyDemoAccountStore(db),
      new FirebaseDemoUsers(getAuth(app)),
      nodeRandomPasswords,
      clock,
    ).execute({ accounts: file.accounts, passwords, resetPasswords: new Set(parsed.reset) });
    for (const outcome of outcomes) {
      output.log(describe(outcome, file.accounts.readme.alias));
    }
    return outcomes.some(({ result }) => result === 'failed') ? 1 : 0;
  } catch (error) {
    // An error without a code: the database, which never repeats the password of its URL, or a bug.
    // Identity Platform's errors all come translated, without the request they failed on.
    output.error(`The demo accounts were not set up. ${messageOf(error)}`);
    return 1;
  } finally {
    await db.destroy();
    await deleteApp(app);
  }
}
