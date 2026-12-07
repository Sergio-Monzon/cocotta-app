import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { API_URL, EMULATOR_SIGN_IN_URL } from './environment';

// The account that the README publishes, as Compose sets it up (T9). The email and the password are
// read from the README itself, with the same patterns as `tests/demo-accounts.spec.ts`, so that the
// tests and the README cannot drift apart. Nothing here writes them down.

const README = join(import.meta.dirname, '..', '..', 'README.md');

/**
 * Answers the question of onboarding of the account of the README through the API, as 17a does
 * (`PATCH /me`), with a token of the emulator. Compose leaves the account without an answer
 * (D-READMERESTORE), and an account without one goes to 17a on each sign-in (D-ONBOARDING): the
 * tests that sign in with it are about other screens, so it lands where they expect, home or the
 * way back. 17a has its own tests, with accounts made for them.
 */
async function answerOnboarding(credentials: { email: string; password: string }): Promise<void> {
  const signIn = await fetch(EMULATOR_SIGN_IN_URL, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ ...credentials, returnSecureToken: true }),
  });
  if (!signIn.ok) throw new Error('The account of the README could not sign in to the emulator.');
  const { idToken } = (await signIn.json()) as { idToken: string };
  const answered = await fetch(`${API_URL}/me`, {
    method: 'PATCH',
    headers: { authorization: `Bearer ${idToken}`, 'content-type': 'application/json' },
    body: JSON.stringify({ onboardingAnswer: 'gusto' }),
  });
  if (!answered.ok) throw new Error('The API did not save the answer of the README account.');
}

/**
 * The email and the password of the account of the README, as the README publishes them, once its
 * question of onboarding has an answer, so that signing in with it never stops at 17a.
 */
export async function readmeCredentials(): Promise<{ email: string; password: string }> {
  const text = await readFile(README, 'utf8');
  const email = /\*\*Correo:\*\* `([^`]+)`/.exec(text)?.[1];
  const password = /\*\*Contraseña:\*\* `([^`]+)`/.exec(text)?.[1];
  if (email === undefined || password === undefined) {
    throw new Error('README.md does not publish the email and the password of the demo account.');
  }
  await answerOnboarding({ email, password });
  return { email, password };
}
