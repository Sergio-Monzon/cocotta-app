import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { API_URL, EMULATOR_SIGN_IN_URL } from './environment';

// The account that the README publishes, as Compose sets it up (T9). The email and the password are
// read from the README itself, with the same patterns as `tests/demo-accounts.spec.ts`, so that the
// tests and the README cannot drift apart. Nothing here writes them down.

const README = join(import.meta.dirname, '..', '..', 'README.md');

/** The email and the password of the account of the README, as the README publishes them. */
export async function readmeCredentials(): Promise<{ email: string; password: string }> {
  const text = await readFile(README, 'utf8');
  const email = /\*\*Correo:\*\* `([^`]+)`/.exec(text)?.[1];
  const password = /\*\*Contraseña:\*\* `([^`]+)`/.exec(text)?.[1];
  if (email === undefined || password === undefined) {
    throw new Error('README.md does not publish the email and the password of the demo account.');
  }
  return { email, password };
}

/**
 * The answer of this worker, once given. Every test that needs it gives the same one, so a worker
 * answers once, and the specs that run in parallel write the account as little as they can.
 */
let answered: Promise<void> | undefined;

async function answer(): Promise<void> {
  const signIn = await fetch(EMULATOR_SIGN_IN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...(await readmeCredentials()), returnSecureToken: true }),
  });
  if (!signIn.ok) throw new Error('The account of the README could not sign in to the emulator.');
  const { idToken } = (await signIn.json()) as { idToken: string };
  const saved = await fetch(`${API_URL}/me`, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${idToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ onboardingAnswer: 'gusto' }),
  });
  if (!saved.ok) throw new Error('The API did not save the answer of the README account.');
}

/**
 * Answers the question of onboarding of the account of the README through the API, as 17a does
 * (`PATCH /me`), with a token of the emulator. Compose leaves the account without an answer
 * (D-READMERESTORE), and an account without one goes to 17a on each sign-in (D-ONBOARDING). Only
 * the tests that sign in with it and expect home or the way back call it: they are about other
 * screens. 17a has its own tests, with accounts made for them.
 */
export function answerReadmeOnboarding(): Promise<void> {
  answered ??= answer().catch((failure: unknown) => {
    // A failure is not kept: the next test that needs the answer asks again.
    answered = undefined;
    throw failure;
  });
  return answered;
}
