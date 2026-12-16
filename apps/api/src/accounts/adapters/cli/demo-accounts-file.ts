import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import {
  type DemoAccountsResult,
  parseDemoAccounts,
} from '../../application/use-cases/demo-accounts.js';

/** The file of the demo accounts, inside the folder of the demo seeds (ADR-0004). */
export const DEMO_ACCOUNTS_FILE = 'accounts.json';

/**
 * Reads `accounts.json` of `folder` and checks it with the rules of the domain. A missing file, or
 * one that is not JSON, comes back as one more problem: the passwords in it are never repeated.
 */
export async function readDemoAccountsFile(folder: string): Promise<DemoAccountsResult> {
  let text: string;
  try {
    text = await readFile(join(folder, DEMO_ACCOUNTS_FILE), 'utf8');
  } catch {
    return { ok: false, problems: [`${DEMO_ACCOUNTS_FILE} cannot be read in ${folder}`] };
  }
  let json: unknown;
  try {
    json = JSON.parse(text);
  } catch {
    // The error of `JSON.parse` quotes the text around the mistake, which may be a password.
    return { ok: false, problems: [`${DEMO_ACCOUNTS_FILE} is not JSON`] };
  }
  return parseDemoAccounts(json);
}
