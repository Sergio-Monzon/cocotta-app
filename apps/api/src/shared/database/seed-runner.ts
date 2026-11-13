import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { sql } from 'kysely';

import { createDatabase } from './database.js';

export interface SeedOutput {
  log(message: string): void;
  error(message: string): void;
}

/** The default `sort()` compares character codes, so the order is the same on every machine. */
export function selectSeedFiles(names: readonly string[]): string[] {
  return names.filter((name) => name.endsWith('.sql')).sort();
}

function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/**
 * Applies the `.sql` files of a folder, in name order, inside one transaction: either all of them
 * apply or none does. Returns the names applied. It keeps no record of past runs, so every file runs
 * every time, and a file must leave the same result when it runs again (ADR-0004).
 */
export async function runSeeds({
  connectionString,
  folder,
}: {
  connectionString: string;
  folder: string;
}): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true });
  const files = selectSeedFiles(
    entries.filter((entry) => entry.isFile()).map((entry) => entry.name),
  );
  if (files.length === 0) return [];

  const db = createDatabase(connectionString);
  try {
    await db.transaction().execute(async (transaction) => {
      for (const file of files) {
        const text = await readFile(join(folder, file), 'utf8');
        try {
          await sql.raw(text).execute(transaction);
        } catch (error) {
          throw new Error(`${file}: ${messageOf(error)}`, { cause: error });
        }
      }
    });
  } finally {
    await db.destroy();
  }
  return files;
}

/** The command line behind `pnpm db:seed` and Compose. Returns the exit code of the process. */
export async function runSeedCommand(
  args: readonly string[],
  env: Readonly<Record<string, string | undefined>>,
  output: SeedOutput = console,
): Promise<number> {
  const folder = args[0];
  const connectionString = env.DATABASE_URL;
  if (folder === undefined || !connectionString) {
    output.error('Usage: DATABASE_URL=<connection string> seed <folder>');
    return 1;
  }

  try {
    const files = await runSeeds({ connectionString, folder });
    output.log(
      files.length === 0
        ? `No .sql files in ${folder}: nothing to apply.`
        : `Applied ${String(files.length)} seed files from ${folder}: ${files.join(', ')}`,
    );
    return 0;
  } catch (error) {
    output.error(`Seeds failed and nothing was applied. ${messageOf(error)}`);
    return 1;
  }
}
