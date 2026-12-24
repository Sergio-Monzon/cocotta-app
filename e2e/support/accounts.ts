import { execFile } from 'node:child_process';
import { join } from 'node:path';
import { promisify } from 'node:util';

import { expect, type APIRequestContext, type Page, type Route } from '@playwright/test';

import {
  API_URL,
  EMULATOR_PROJECT,
  EMULATOR_SIGN_IN_URL,
  EMULATOR_URL,
  WEB_URL,
} from './environment';

// Accounts made for one test, against the Compose environment, as a person and the PO make them:
// an invitation from the PO's own script (T9), and the sign-up of the API (`POST /accounts`), whose
// email Identity Platform leaves unverified (D-INVITE). Every value is made up, with `example.com`.

const REPOSITORY_ROOT = join(import.meta.dirname, '..', '..');

/** Runs a command in a service of Compose, as `docker compose exec`, and gives what it printed. */
async function inService(service: string, ...command: string[]): Promise<string> {
  const { stdout } = await promisify(execFile)(
    'docker',
    ['compose', 'exec', '-T', service, ...command],
    { cwd: REPOSITORY_ROOT, timeout: 120_000 },
  );
  return stdout;
}

/**
 * A new invitation code, from `invitation:create` in the container of the API, which has the
 * `DATABASE_URL` of Compose. The script prints the code once, alone on a line, indented by two spaces.
 */
export async function newInvitationCode(): Promise<string> {
  const printed = await inService('api', 'npm', 'run', '--silent', 'invitation:create');
  const code = /^ {2}(\S+)$/m.exec(printed)?.[1];
  if (code === undefined) throw new Error('The invitation script printed no code.');
  return code;
}

/**
 * A part of an email or an alias that no other test of any run has: the time, and a few random
 * characters in case two workers ask in the same millisecond. Letters and digits only, as an alias
 * and the guard of `deleteAccountRow` take it.
 */
export function uniqueId(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export interface TestAccount {
  readonly email: string;
  readonly password: string;
  readonly alias: string;
}

/**
 * An account made for one test with an invitation, as a person signs up, whose email is not
 * verified yet. Its alias and its email are new on each run; its password follows D-PASSWORD15 and
 * D-PASSWORDWORDS.
 */
export async function signUpUnverified(request: APIRequestContext): Promise<TestAccount> {
  const id = uniqueId();
  const account = {
    email: `e2e-${id}@example.com`,
    password: 'una frase larga para las pruebas',
    alias: `e2e_${id}`,
  };
  const response = await request.post(`${API_URL}/accounts`, {
    data: { invitationCode: await newInvitationCode(), ...account, timeZone: 'Europe/Madrid' },
  });
  expect(response.status()).toBe(201);
  return account;
}

/**
 * Deletes the row of an account made by these tests, and only that: its user stays in the emulator,
 * so its tokens still verify, and the guard of the API answers 401 `ACCOUNT_NOT_FOUND` to them, as
 * to an account deleted from another device (ADR-0011). Only the alias of a test account goes, and
 * it never becomes part of the SQL: the shell hands it to psql as the variable `alias` (`"$1"`),
 * and psql quotes it as a literal with `:'alias'`. psql only reads its variables in what arrives
 * through its input, not with `--command`, so the statement goes in a heredoc that the shell leaves
 * as written. `ON_ERROR_STOP` makes a failed statement fail the command too.
 */
export async function deleteAccountRow(alias: string): Promise<void> {
  if (!/^e2e_[a-z0-9]+$/.test(alias)) throw new Error('Only the accounts of these tests go.');
  const script = [
    'psql --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --no-psqlrc --quiet \\',
    `  -v ON_ERROR_STOP=1 -v alias="$1" <<'SQL'`,
    `DELETE FROM accounts WHERE alias = :'alias';`,
    'SQL',
  ].join('\n');
  await inService('postgres', 'sh', '-c', script, 'sh', alias);
}

/**
 * The code of the last verification email that the emulator kept for `email`, without using it, as
 * a person finds it in the link of their inbox: the emulator sends nothing, and keeps the codes it
 * would have sent.
 */
export async function verificationCodeInEmulator(
  request: APIRequestContext,
  email: string,
): Promise<string> {
  const listed = await request.get(
    `${EMULATOR_URL}/emulator/v1/projects/${EMULATOR_PROJECT}/oobCodes`,
  );
  const { oobCodes } = (await listed.json()) as {
    oobCodes: { email: string; oobCode: string; requestType: string }[];
  };
  const sent = oobCodes.findLast(
    (code) => code.email === email && code.requestType === 'VERIFY_EMAIL',
  );
  if (sent === undefined) throw new Error('The emulator kept no verification email.');
  return sent.oobCode;
}

/**
 * Opens the link of the last verification email that the emulator kept for `email`, as a person
 * opens it from their inbox, outside the page. The same request as `applyActionCode` of the web SDK
 * (`accounts:update` with the `oobCode`).
 */
export async function verifyEmailInEmulator(
  request: APIRequestContext,
  email: string,
): Promise<void> {
  const applied = await request.post(
    `${EMULATOR_URL}/identitytoolkit.googleapis.com/v1/accounts:update?key=fake-api-key`,
    { data: { oobCode: await verificationCodeInEmulator(request, email) } },
  );
  expect(applied.ok()).toBe(true);
}

/**
 * The code of the last email to reset the password that the emulator kept for `email`, as a person
 * finds it in the link of their inbox: the emulator sends nothing, and keeps the codes it would have
 * sent. It never keeps one for an address without an account.
 */
export async function passwordResetCodeInEmulator(
  request: APIRequestContext,
  email: string,
): Promise<string> {
  const listed = await request.get(
    `${EMULATOR_URL}/emulator/v1/projects/${EMULATOR_PROJECT}/oobCodes`,
  );
  const { oobCodes } = (await listed.json()) as {
    oobCodes: { email: string; oobCode: string; requestType: string }[];
  };
  const sent = oobCodes.findLast(
    (code) => code.email === email && code.requestType === 'PASSWORD_RESET',
  );
  if (sent === undefined) throw new Error('The emulator kept no email to reset the password.');
  return sent.oobCode;
}

/** Signs in on c1 with an email and a password, as a person does. */
export async function signInWith(
  page: Page,
  { email, password }: { email: string; password: string },
): Promise<void> {
  const main = page.getByRole('main');
  await main.getByRole('textbox', { name: 'Correo electrónico' }).fill(email);
  // A hidden password has no role, and «Mostrar la contraseña» also says «contraseña».
  await main.getByLabel('Contraseña', { exact: true }).fill(password);
  await main.getByRole('button', { name: 'Iniciar sesión' }).click();
}

/**
 * Opens Ajustes with the tab «Perfil», as a person does. A new account is first asked the question of
 * onboarding, which has no tab bar: it leaves it by the header, which saves nothing (ADR-0012).
 */
export async function openProfileTab(page: Page): Promise<void> {
  const tab = page.getByRole('link', { name: 'Perfil', exact: true });
  const question = page.getByRole('heading', { level: 1, name: '¿Cómo sueles cocinar?' });
  await expect(tab.or(question)).toBeVisible();
  if (await question.isVisible()) {
    await page.getByRole('banner').getByRole('link', { name: 'Cocotta' }).click();
  }
  await tab.click();
}

/**
 * Answers a request to the API as the API would answer 401 `ACCOUNT_NOT_FOUND`, with the header of
 * CORS that lets the page read it. Only to reach c15 where no request of the page would get a 401
 * on its own: what a real 401 does is tested with an account deleted here.
 */
export function refuseTheSession(route: Route): Promise<void> {
  return route.fulfill({
    status: 401,
    headers: { 'access-control-allow-origin': WEB_URL },
    json: { statusCode: 401, code: 'ACCOUNT_NOT_FOUND' },
  });
}

/**
 * An account made for one test, as `signUpUnverified` makes it, whose email is then verified as a
 * person does it: the emulator keeps a verification email, as the sign-up of the web asks for it,
 * and its link is opened outside the page. Its question of onboarding has no answer yet.
 */
export async function signUpVerified(request: APIRequestContext): Promise<TestAccount> {
  const account = await signUpUnverified(request);
  const signedIn = await request.post(EMULATOR_SIGN_IN_URL, {
    data: { email: account.email, password: account.password, returnSecureToken: true },
  });
  expect(signedIn.ok()).toBe(true);
  const { idToken } = (await signedIn.json()) as { idToken: string };
  const sent = await request.post(
    `${EMULATOR_URL}/identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=fake-api-key`,
    { data: { requestType: 'VERIFY_EMAIL', idToken } },
  );
  expect(sent.ok()).toBe(true);
  await verifyEmailInEmulator(request, account.email);
  return account;
}

/**
 * The answer of the question of onboarding that the API keeps for an account, read with a token of
 * the emulator, as the web reads it with `GET /me`.
 */
export async function onboardingAnswerOf(
  request: APIRequestContext,
  { email, password }: { email: string; password: string },
): Promise<unknown> {
  const signedIn = await request.post(EMULATOR_SIGN_IN_URL, {
    data: { email, password, returnSecureToken: true },
  });
  expect(signedIn.ok()).toBe(true);
  const { idToken } = (await signedIn.json()) as { idToken: string };
  const me = await request.get(`${API_URL}/me`, {
    headers: { authorization: `Bearer ${idToken}` },
  });
  expect(me.ok()).toBe(true);
  return ((await me.json()) as { onboardingAnswer: unknown }).onboardingAnswer;
}

/** A verified account that already answered the question of onboarding, so signing in brings it back. */
export async function signUpOnboarded(request: APIRequestContext): Promise<TestAccount> {
  const account = await signUpVerified(request);
  const saved = await request.patch(`${API_URL}/me`, {
    headers: { authorization: `Bearer ${await idTokenOf(request, account)}` },
    data: { onboardingAnswer: 'gusto' },
  });
  expect(saved.ok()).toBe(true);
  return account;
}

/** An ID token of the emulator for an account, as the web SDK gets one when it signs in. */
export async function idTokenOf(
  request: APIRequestContext,
  { email, password }: { email: string; password: string },
): Promise<string> {
  const signedIn = await request.post(EMULATOR_SIGN_IN_URL, {
    data: { email, password, returnSecureToken: true },
  });
  expect(signedIn.ok()).toBe(true);
  return ((await signedIn.json()) as { idToken: string }).idToken;
}

/**
 * The choices of ACC-1 that the API keeps for an account, or `null` while it has none, read with a
 * token of the emulator, as the web reads them with `GET /me` (D-ACCSYNCAPI).
 */
export async function accessibilityOf(
  request: APIRequestContext,
  account: { email: string; password: string },
): Promise<unknown> {
  const me = await request.get(`${API_URL}/me`, {
    headers: { authorization: `Bearer ${await idTokenOf(request, account)}` },
  });
  expect(me.ok()).toBe(true);
  return ((await me.json()) as { accessibility: unknown }).accessibility;
}

/** Keeps choices of ACC-1 in an account with `PATCH /me`, as another device of the person does. */
export async function keepAccessibilityOf(
  request: APIRequestContext,
  account: { email: string; password: string },
  accessibility: Record<string, string | number>,
): Promise<void> {
  const changed = await request.patch(`${API_URL}/me`, {
    headers: { authorization: `Bearer ${await idTokenOf(request, account)}` },
    data: { accessibility },
  });
  expect(changed.ok()).toBe(true);
}

/** What `GET /me` gives for an account, read with a token of the emulator, as Ajustes reads it. */
export async function accountOf(
  request: APIRequestContext,
  account: { email: string; password: string },
): Promise<{
  alias: string;
  timeZone: string;
  pendingTimeZone: { timeZone: string; startsOn: string } | null;
  onboardingAnswer: 'gusto' | 'diario' | null;
  aliasChange: { allowed: boolean; firstAllowedOn: string };
}> {
  const me = await request.get(`${API_URL}/me`, {
    headers: { authorization: `Bearer ${await idTokenOf(request, account)}` },
  });
  expect(me.ok()).toBe(true);
  return (await me.json()) as Awaited<ReturnType<typeof accountOf>>;
}

/**
 * Moves the last alias change of an account back 31 days, so that Ajustes offers «Cambiar el alias»:
 * a new account, and the one of the README, count their 30 days from their creation (D-ALIASFIRST).
 * Only the accounts of these tests and the alias of the README. The alias never becomes part of the
 * SQL, as in `deleteAccountRow`.
 */
export async function allowAliasChange(alias: string): Promise<void> {
  if (!/^(e2e_[a-z0-9]+|demo)$/.test(alias)) throw new Error('Only the accounts of these tests.');
  const script = [
    'psql --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --no-psqlrc --quiet \\',
    `  -v ON_ERROR_STOP=1 -v alias="$1" <<'SQL'`,
    `UPDATE accounts SET alias_changed_at = now() - interval '31 days' WHERE alias = :'alias';`,
    'SQL',
  ].join('\n');
  await inService('postgres', 'sh', '-c', script, 'sh', alias);
}

/**
 * Runs one statement of psql in the database of Compose with `value` as its variable `value`, and
 * gives what it printed, without headers or alignment. The value never becomes part of the SQL, as
 * in `deleteAccountRow`: psql quotes it as a literal with `:'value'`.
 */
async function queryWith(statement: string, value: string): Promise<string> {
  const script = [
    'psql --username="$POSTGRES_USER" --dbname="$POSTGRES_DB" --no-psqlrc --quiet \\',
    `  --tuples-only --no-align -v ON_ERROR_STOP=1 -v value="$1" <<'SQL'`,
    statement,
    'SQL',
  ].join('\n');
  return inService('postgres', 'sh', '-c', script, 'sh', value);
}

/**
 * The key of the alias that the row of an account points to (ADR-0013 § 6), or nothing once the row
 * is gone, as after deleting the account. Only the accounts of these tests.
 */
export async function aliasKeyOf(alias: string): Promise<string | undefined> {
  if (!/^e2e_[a-z0-9]+$/.test(alias)) throw new Error('Only the accounts of these tests.');
  const printed = await queryWith(`SELECT alias_key FROM accounts WHERE alias = :'value';`, alias);
  const key = printed.replace(/\r?\n$/, '');
  return key === '' ? undefined : key;
}

/** Whether `alias_keys` still has a key: deleting the account leaves it there, retired (ADR-0013). */
export async function aliasKeyIsKept(key: string): Promise<boolean> {
  const printed = await queryWith(`SELECT count(*) FROM alias_keys WHERE key = :'value';`, key);
  return printed.trim() === '1';
}

/**
 * Whether Identity Platform still lets an email and a password in, asked to the emulator as the web
 * SDK signs in. Once the account is deleted, its user is gone, and it never does.
 */
export async function signsInToEmulator(
  request: APIRequestContext,
  { email, password }: { email: string; password: string },
): Promise<boolean> {
  const signedIn = await request.post(EMULATOR_SIGN_IN_URL, {
    data: { email, password, returnSecureToken: true },
  });
  return signedIn.ok();
}
