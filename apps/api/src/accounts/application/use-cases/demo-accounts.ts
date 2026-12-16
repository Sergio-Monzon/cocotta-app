import { checkPassword, parseAlias, parseEmail, parseTimeZone } from '@cocotta/domain';

// The demo accounts of `seeds/demo/accounts.json` (T9): the README account, whose password the
// README publishes (ADR-0003), and the private ones of the PO, whose password on the emulator is a
// throwaway of the repository and, anywhere else, one that the script draws (D3). Every field goes
// through the same rules of the domain as a sign-up.

/** What every demo account has: its uid, its alias in its stored form and its key, and its email. */
interface DemoAccountBase {
  /** The uid here and in Identity Platform, fixed, so that running the script again finds it. */
  id: string;
  alias: string;
  /** The UTS #39 key of the alias (ADR-0013). */
  aliasKey: string;
  email: string;
}

/** The README account: no privileges, never deleted, and with its alias frozen (D1). */
export interface ReadmeDemoAccount extends DemoAccountBase {
  /** Public on purpose: the README publishes it (ADR-0003, D4). */
  password: string;
}

/** A private account of the PO, with its password only for the emulator (D3). */
export interface PrivateDemoAccount extends DemoAccountBase {
  /** Never used outside the emulator, where the script draws a password instead. */
  emulatorPassword: string;
}

export interface DemoAccounts {
  /** Europe/Madrid, the zone in which every demo account starts (D-TZ). */
  timeZone: string;
  readme: ReadmeDemoAccount;
  private: PrivateDemoAccount[];
}

export type DemoAccountsResult =
  | { readonly ok: true; readonly accounts: DemoAccounts }
  | { readonly ok: false; readonly problems: string[] };

/** `createUser` of Identity Platform takes a uid of 1 to 128 characters. */
const MAX_UID_LENGTH = 128;

type Fields = Record<string, unknown>;

function isObject(value: unknown): value is Fields {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Collects every problem of the file, so the PO sees them all at once. None holds a password. */
class Problems {
  readonly list: string[] = [];

  add(path: string, problem: string): void {
    this.list.push(`${path}: ${problem}`);
  }

  text(fields: Fields, name: string, path: string): string | undefined {
    const value = fields[name];
    if (typeof value === 'string') return value;
    this.add(`${path}.${name}`, 'not a text');
    return undefined;
  }
}

/** The fields that every account has, checked as the sign-up checks them. */
function base(fields: Fields, path: string, problems: Problems): DemoAccountBase | undefined {
  const id = problems.text(fields, 'id', path);
  const written = problems.text(fields, 'alias', path);
  const writtenEmail = problems.text(fields, 'email', path);
  if (id === undefined || written === undefined || writtenEmail === undefined) return undefined;

  if (id.length === 0 || id.length > MAX_UID_LENGTH) {
    problems.add(`${path}.id`, 'not from 1 to 128 characters');
  }
  const alias = parseAlias(written);
  if (!alias.ok) problems.add(`${path}.alias`, alias.violation);
  else if (alias.alias !== written) {
    problems.add(`${path}.alias`, `not in its stored form, "${alias.alias}"`);
  }
  const email = parseEmail(writtenEmail);
  if (!email.ok) problems.add(`${path}.email`, email.violation);

  return alias.ok
    ? { id, alias: alias.alias, aliasKey: alias.key, email: writtenEmail }
    : undefined;
}

/** The password policy, with the alias and the email as words of the context (D-PASSWORDWORDS). */
function password(
  fields: Fields,
  name: string,
  path: string,
  account: DemoAccountBase,
  problems: Problems,
): string | undefined {
  const value = problems.text(fields, name, path);
  if (value === undefined) return undefined;
  const check = checkPassword(value, { alias: account.alias, email: account.email });
  if (!check.ok) problems.add(`${path}.${name}`, check.violation);
  return value;
}

function readme(value: unknown, problems: Problems): ReadmeDemoAccount | undefined {
  if (!isObject(value)) {
    problems.add('readme', 'not an object');
    return undefined;
  }
  const account = base(value, 'readme', problems);
  if (account === undefined) return undefined;
  const published = password(value, 'password', 'readme', account, problems);
  return published === undefined ? undefined : { ...account, password: published };
}

function privateAccount(
  value: unknown,
  path: string,
  problems: Problems,
): PrivateDemoAccount | undefined {
  if (!isObject(value)) {
    problems.add(path, 'not an object');
    return undefined;
  }
  const account = base(value, path, problems);
  if (account === undefined) return undefined;
  const local = password(value, 'emulatorPassword', path, account, problems);
  return local === undefined ? undefined : { ...account, emulatorPassword: local };
}

/** No two accounts share a uid, an email or a key: the tables and Identity Platform would refuse. */
function checkDistinct(accounts: DemoAccountBase[], paths: string[], problems: Problems): void {
  const seen = { id: new Set<string>(), aliasKey: new Set<string>(), email: new Set<string>() };
  accounts.forEach((account, index) => {
    const path = paths[index] ?? '';
    if (seen.id.has(account.id)) problems.add(`${path}.id`, 'the same as another account');
    if (seen.aliasKey.has(account.aliasKey)) {
      problems.add(`${path}.alias`, 'confusable with another account');
    }
    if (seen.email.has(account.email.toLowerCase())) {
      problems.add(`${path}.email`, 'the same as another account');
    }
    seen.id.add(account.id);
    seen.aliasKey.add(account.aliasKey);
    seen.email.add(account.email.toLowerCase());
  });
}

/**
 * Reads the parsed JSON of `seeds/demo/accounts.json`: a `timeZone`, one `readme` account and a list
 * of `private` ones. Every problem comes back at once, each one with its path, as in
 * `private[0].alias: reserved`, and never with the value of a password.
 */
export function parseDemoAccounts(json: unknown): DemoAccountsResult {
  if (!isObject(json)) return { ok: false, problems: ['the file is not an object'] };
  const problems = new Problems();

  const timeZone = typeof json.timeZone === 'string' ? parseTimeZone(json.timeZone) : undefined;
  if (timeZone === undefined) problems.add('timeZone', 'not a text');
  else if (!timeZone.ok) problems.add('timeZone', timeZone.violation);

  const readmeAccount = readme(json.readme, problems);
  const privateList = Array.isArray(json.private) ? (json.private as unknown[]) : undefined;
  if (privateList === undefined) problems.add('private', 'not a list');
  const privateAccounts = (privateList ?? []).map((value, index) =>
    privateAccount(value, `private[${String(index)}]`, problems),
  );

  const all = [readmeAccount, ...privateAccounts];
  const paths = ['readme', ...privateAccounts.map((_, index) => `private[${String(index)}]`)];
  checkDistinct(
    all.filter((account) => account !== undefined),
    paths.filter((_, index) => all[index] !== undefined),
    problems,
  );

  if (
    problems.list.length > 0 ||
    timeZone?.ok !== true ||
    readmeAccount === undefined ||
    privateAccounts.some((account) => account === undefined)
  ) {
    return { ok: false, problems: problems.list };
  }
  return {
    ok: true,
    accounts: {
      timeZone: timeZone.timeZone,
      readme: readmeAccount,
      private: privateAccounts.filter((account) => account !== undefined),
    },
  };
}
