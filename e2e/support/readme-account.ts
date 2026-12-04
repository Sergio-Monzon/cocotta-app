import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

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
