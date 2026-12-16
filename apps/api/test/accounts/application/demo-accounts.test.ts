import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import { parseDemoAccounts } from '../../../src/accounts/application/use-cases/demo-accounts.js';

const SEEDS_FILE = new URL('../../../seeds/demo/accounts.json', import.meta.url);

const README = {
  id: '7e1fe35c-b4e8-4d1c-b324-4f369157e671',
  alias: 'demo',
  email: 'demo@example.com',
  password: 'tomate azul lunes cuchara',
};
const PRIVATE = {
  id: '16a3b154-d07c-4992-9119-75304af80f93',
  alias: 'pruebas_uno',
  email: 'pruebas.uno@example.com',
  emulatorPassword: 'primera cuenta del emulador local',
};

function file(changes: Record<string, unknown> = {}): Record<string, unknown> {
  return { timeZone: 'Europe/Madrid', readme: README, private: [PRIVATE], ...changes };
}

function problemsOf(json: unknown): string[] {
  const result = parseDemoAccounts(json);
  if (result.ok) throw new Error('Expected the file to be refused.');
  return result.problems;
}

describe('The file of the demo accounts (T9)', () => {
  it('reads the one in seeds/demo: the README account and two private ones, in Europe/Madrid', async () => {
    const json: unknown = JSON.parse(await readFile(SEEDS_FILE, 'utf8'));

    const result = parseDemoAccounts(json);

    if (!result.ok) throw new Error(result.problems.join('\n'));
    expect(result.accounts.timeZone).toBe('Europe/Madrid');
    expect(result.accounts.readme).toMatchObject({
      alias: 'demo',
      email: 'demo@example.com',
      password: 'tomate azul lunes cuchara',
    });
    expect(result.accounts.private.map(({ alias, email }) => ({ alias, email }))).toEqual([
      { alias: 'pruebas_uno', email: 'pruebas.uno@example.com' },
      { alias: 'pruebas_dos', email: 'pruebas.dos@example.com' },
    ]);
  });

  it('keeps the key of each alias, which the table of keys needs (ADR-0013)', () => {
    const result = parseDemoAccounts(file());

    if (!result.ok) throw new Error(result.problems.join('\n'));
    // «m» has «rn» as its prototype in UTS #39 (ADR-0013).
    expect(result.accounts.readme.aliasKey).toBe('derno');
    expect(result.accounts.private[0]?.aliasKey).toBe('pruebas_uno');
  });

  it('refuses what is not an object with the three parts', () => {
    expect(problemsOf(null)).toEqual(['the file is not an object']);
    expect(problemsOf(file({ readme: undefined }))).toContain('readme: not an object');
    expect(problemsOf(file({ private: {} }))).toContain('private: not a list');
    expect(problemsOf(file({ private: ['pruebas_uno'] }))).toContain('private[0]: not an object');
    expect(problemsOf(file({ timeZone: 3 }))).toContain('timeZone: not a text');
  });

  it('refuses a field that is missing or is not a text, and names it', () => {
    expect(problemsOf(file({ readme: { ...README, email: undefined } }))).toContain(
      'readme.email: not a text',
    );
    expect(problemsOf(file({ private: [{ ...PRIVATE, emulatorPassword: 7 }] }))).toContain(
      'private[0].emulatorPassword: not a text',
    );
  });

  it('applies the rules of the domain to each account, as the sign-up does', () => {
    expect(problemsOf(file({ timeZone: 'Mars/Olympus' }))).toContain('timeZone: invalid_time_zone');
    expect(problemsOf(file({ readme: { ...README, alias: 'soporte' } }))).toContain(
      'readme.alias: reserved',
    );
    expect(problemsOf(file({ readme: { ...README, email: 'demo.example.com' } }))).toContain(
      'readme.email: invalid_email',
    );
    expect(problemsOf(file({ readme: { ...README, id: '' } }))).toContain(
      'readme.id: not from 1 to 128 characters',
    );
  });

  it('wants each alias in its stored form, so the file says what the table will hold', () => {
    expect(problemsOf(file({ readme: { ...README, alias: 'Demo' } }))).toContain(
      'readme.alias: not in its stored form, "demo"',
    );
  });

  it('applies the password policy, with the alias and the email (D-PASSWORD15, D-PASSWORDWORDS)', () => {
    expect(problemsOf(file({ readme: { ...README, password: 'tomate azul' } }))).toContain(
      'readme.password: too_short',
    );
    expect(
      problemsOf(
        file({ private: [{ ...PRIVATE, emulatorPassword: 'pruebas_uno en el emulador' }] }),
      ),
    ).toContain('private[0].emulatorPassword: contains_context');
  });

  it('never repeats a password in what it refuses', () => {
    const problems = problemsOf(
      file({ readme: { ...README, password: 'cocotta es mi contraseña' } }),
    ).join('\n');

    expect(problems).toContain('readme.password: contains_context');
    expect(problems).not.toContain('cocotta es mi');
  });

  it('refuses two accounts with the same id, the same email or confusable aliases', () => {
    const twin = { ...PRIVATE, id: README.id, alias: 'pruebas_un0', email: 'demo@example.com' };

    const problems = problemsOf(file({ private: [PRIVATE, twin] }));

    expect(problems).toEqual([
      'private[1].id: the same as another account',
      'private[1].alias: confusable with another account',
      'private[1].email: the same as another account',
    ]);
  });
});
