import { exec } from 'node:child_process';
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { PostgreSqlContainer, type StartedPostgreSqlContainer } from '@testcontainers/postgresql';
import { sql, type Kysely } from 'kysely';

import { createDatabase, type Database } from '../../../src/shared/database/database.js';

const API_ROOT = fileURLToPath(new URL('../../../', import.meta.url));
const MIGRATIONS_FOLDER = fileURLToPath(new URL('../../../migrations/', import.meta.url));
const COMPOSE_FILE = new URL('../../../../../compose.yaml', import.meta.url);

export const DEMO_SEEDS_FOLDER = fileURLToPath(new URL('../../../seeds/demo/', import.meta.url));

export function seedFixture(name: string): string {
  return fileURLToPath(new URL(`../fixtures/seeds/${name}/`, import.meta.url));
}

/**
 * `compose.yaml` is the only place that names the Postgres version, and these tests read it from
 * there, so the two cannot drift apart (ADR-0005). Anything unexpected fails the run.
 */
export async function composePostgresImage(): Promise<string> {
  const compose = await readFile(COMPOSE_FILE, 'utf8');
  const images = [...compose.matchAll(/^\s*image:\s*(postgres:\S+)\s*$/gm)];
  const image = images[0]?.[1];
  if (images.length !== 1 || image === undefined) {
    throw new Error(`Expected one Postgres image in compose.yaml, found ${String(images.length)}`);
  }
  return image;
}

export async function startPostgres(): Promise<StartedPostgreSqlContainer> {
  return new PostgreSqlContainer(await composePostgresImage()).start();
}

/** Each test gets its own database, created from scratch, so that no test sees another's state. */
export async function createEmptyDatabase(
  container: StartedPostgreSqlContainer,
  name: string,
): Promise<string> {
  const admin = createDatabase(container.getConnectionUri());
  try {
    await sql`create database ${sql.id(name)}`.execute(admin);
  } finally {
    await admin.destroy();
  }
  const url = new URL(container.getConnectionUri());
  url.pathname = `/${name}`;
  return url.toString();
}

/** Runs a script of `apps/api/package.json`, the same way a person does. */
async function runApiScript(command: string, databaseUrl: string): Promise<string> {
  const { stdout } = await promisify(exec)(`pnpm run --silent ${command}`, {
    cwd: API_ROOT,
    env: { ...process.env, DATABASE_URL: databaseUrl },
  });
  return stdout;
}

export function migrateUp(databaseUrl: string): Promise<string> {
  return runApiScript('migrate', databaseUrl);
}

/** A database of its own with every migration applied, for the tests of the tables. */
export async function createMigratedDatabase(
  container: StartedPostgreSqlContainer,
  name: string,
): Promise<Kysely<Database>> {
  const url = await createEmptyDatabase(container, name);
  await migrateUp(url);
  return createDatabase(url);
}

/** Reverts the migrations from this one on, by a part of its name. */
export async function migrateDownBefore(name: string, databaseUrl: string): Promise<string> {
  const files = (await readdir(MIGRATIONS_FOLDER)).sort();
  const from = files.findIndex((file) => file.includes(name));
  if (from === -1) throw new Error(`No migration is called ${name}`);
  return runApiScript(`migrate:down ${String(files.length - from)}`, databaseUrl);
}

/** Reverts every migration, not just the last one, so this keeps meaning the same as more arrive. */
export async function migrateAllTheWayDown(databaseUrl: string): Promise<string> {
  const { length } = await readdir(MIGRATIONS_FOLDER);
  return runApiScript(`migrate:down ${String(length)}`, databaseUrl);
}

export async function extensionNames(db: Kysely<Database>): Promise<string[]> {
  const { rows } = await sql<{ extname: string }>`
    select extname from pg_extension order by extname
  `.execute(db);
  return rows.map(({ extname }) => extname);
}

/** Rows in every table of the schema, apart from the migration tool's own record. */
export async function rowCounts(db: Kysely<Database>): Promise<Record<string, number>> {
  const { rows: tables } = await sql<{ table_name: string }>`
    select table_name from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE' and table_name <> 'pgmigrations'
    order by table_name
  `.execute(db);

  const counts: Record<string, number> = {};
  for (const { table_name: table } of tables) {
    const { rows } = await sql<{ count: string }>`
      select count(*) as count from ${sql.table(table)}
    `.execute(db);
    counts[table] = Number(rows[0]?.count);
  }
  return counts;
}
