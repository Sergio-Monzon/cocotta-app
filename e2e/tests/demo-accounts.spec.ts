import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { expect, test } from '@playwright/test';

import { API_URL, EMULATOR_SIGN_IN_URL } from '../support/environment';

// The account that the README publishes, as Compose sets it up (T9): the email and the password are
// read from the README itself, so the two cannot drift apart. The web has no sign-in yet (T10), so
// this signs in as the web SDK will, against the emulator, and calls the API with that token.

const README = join(import.meta.dirname, '..', '..', 'README.md');

async function publishedCredentials(): Promise<{ email: string; password: string }> {
  const text = await readFile(README, 'utf8');
  const email = /\*\*Correo:\*\* `([^`]+)`/.exec(text)?.[1];
  const password = /\*\*Contraseña:\*\* `([^`]+)`/.exec(text)?.[1];
  if (email === undefined || password === undefined) {
    throw new Error('README.md does not publish the email and the password of the demo account.');
  }
  return { email, password };
}

test.describe('The account of the README', () => {
  test('signs in with what the README publishes, and the API knows it', async ({ request }) => {
    const credentials = await publishedCredentials();

    const signIn = await request.post(EMULATOR_SIGN_IN_URL, {
      data: { ...credentials, returnSecureToken: true },
    });
    expect(signIn.ok()).toBe(true);
    const { idToken } = (await signIn.json()) as { idToken: string };

    const me = await request.get(`${API_URL}/me`, {
      headers: { authorization: `Bearer ${idToken}` },
    });

    expect(me.status()).toBe(200);
    expect(await me.json()).toMatchObject({
      alias: 'demo',
      emailVerified: true,
      timeZone: 'Europe/Madrid',
    });

    // D-READMEALIAS: whoever holds the password cannot take its alias away from the next visitor.
    const rename = await request.patch(`${API_URL}/me/alias`, {
      headers: { authorization: `Bearer ${idToken}` },
      data: { alias: 'otro.nombre' },
    });
    expect(rename.status()).toBe(403);
    expect(await rename.json()).toEqual({ statusCode: 403, code: 'ACCOUNT_PROTECTED' });
  });
});
