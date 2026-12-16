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
 * The statements that open or end a transaction, as Postgres spells them: `END` is `COMMIT`, and
 * `ABORT` is `ROLLBACK`. Each must be a whole word, so `ENDING` is not `END`.
 */
const TRANSACTION_CONTROL =
  /(?:BEGIN|START\s+TRANSACTION|COMMIT|END|ROLLBACK|ABORT|PREPARE\s+TRANSACTION)(?![\w$])/iy;

/** What can hide a word from the scan: spaces, a line comment, a quoted string or identifier. */
const SPACE = /\s+/y;
const LINE_COMMENT = /--[^\n]*/y;
const QUOTED = /[Ee]'(?:[^'\\]|\\[\s\S]|'')*'|'(?:[^']|'')*'|"(?:[^"]|"")*"/y;
const DOLLAR_QUOTED = /\$([A-Za-z_][\w]*)?\$[\s\S]*?\$\1\$/y;

/** Where the match of a sticky `pattern` at `index` ends, or `index` when there is none. */
function skip(pattern: RegExp, text: string, index: number): number {
  pattern.lastIndex = index;
  return pattern.test(text) ? pattern.lastIndex : index;
}

/** Where the block comment that opens at `index` ends. Postgres lets them nest. */
function skipBlockComment(text: string, index: number): number {
  let depth = 0;
  let at = index;
  while (at < text.length) {
    if (text.startsWith('/*', at)) {
      depth += 1;
      at += 2;
    } else if (text.startsWith('*/', at)) {
      depth -= 1;
      at += 2;
      if (depth === 0) return at;
    } else {
      at += 1;
    }
  }
  return at;
}

/**
 * The first statement of a seed file that opens or ends a transaction, as it is written, or
 * undefined. The runner applies every file inside one transaction, and such a statement would break
 * that: after a `COMMIT`, what ran before it stays although a later file fails (ADR-0004). Only the
 * start of each statement counts, outside comments, quoted strings and identifiers and dollar-quoted
 * bodies, so the `END` of a `CASE` and the `BEGIN` and `END` of a function body are not taken.
 */
export function findTransactionControl(text: string): string | undefined {
  let at = 0;
  let statementStart = true;
  while (at < text.length) {
    const next = skip(LINE_COMMENT, text, skip(SPACE, text, at));
    if (next !== at) {
      at = next;
    } else if (text.startsWith('/*', at)) {
      at = skipBlockComment(text, at);
    } else if (text[at] === ';') {
      statementStart = true;
      at += 1;
    } else {
      if (statementStart) {
        TRANSACTION_CONTROL.lastIndex = at;
        const found = TRANSACTION_CONTROL.exec(text);
        if (found) return found[0];
        statementStart = false;
      }
      const quoted = skip(DOLLAR_QUOTED, text, skip(QUOTED, text, at));
      at = quoted === at ? at + 1 : quoted;
    }
  }
  return undefined;
}

/**
 * Applies the `.sql` files of a folder, in name order, inside one transaction: either all of them
 * apply or none does. Returns the names applied. It keeps no record of past runs, so every file runs
 * every time, and a file must leave the same result when it runs again (ADR-0004). It reads every
 * file first, and refuses the folder before connecting if one of them opens or ends a transaction.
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

  const seeds = await Promise.all(
    files.map(async (file) => ({ file, text: await readFile(join(folder, file), 'utf8') })),
  );
  for (const { file, text } of seeds) {
    const statement = findTransactionControl(text);
    if (statement !== undefined) {
      throw new Error(
        `${file}: has ${statement}, and seeds run inside one transaction that the runner opens and ends.`,
      );
    }
  }

  const db = createDatabase(connectionString);
  try {
    await db.transaction().execute(async (transaction) => {
      for (const { file, text } of seeds) {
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
