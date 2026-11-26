import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  MODULE_PATH,
  parseConfusables,
  readSources,
  renderConfusablesModule,
  VENDOR_FOLDER,
} from '../../scripts/generate-confusables.mjs';
import { ALIAS_CHARACTERS, RESERVED_ALIASES } from '../../src/alias/alias-lists.js';
import { CONFUSABLES_VERSION, PROTOTYPES } from '../../src/alias/confusables.generated.js';

// The three tests of ADR-0013 § 4. Tests may read files; the domain may not.
const PACKAGE = join(import.meta.dirname, '../..');
const read = (path: string) => readFileSync(join(PACKAGE, path));

/** The SHA-256 that the README of the vendored folder gives for a file of that folder. */
function documentedSha256(file: string): string | undefined {
  const readme = read(`${VENDOR_FOLDER}/README.md`).toString('utf8');
  const row = readme.split('\n').find((line) => line.startsWith(`| \`${file}\` |`));
  return /`([0-9a-f]{64})`/u.exec(row ?? '')?.[1];
}

describe('ADR-0013 § 4: the file of Unicode does not change by accident', () => {
  it.each(['confusables.txt', 'LICENSE.txt'])('%s has the SHA-256 of its README', (file) => {
    const actual = createHash('sha256')
      .update(read(`${VENDOR_FOLDER}/${file}`))
      .digest('hex');

    expect(actual).toBe(documentedSha256(file));
  });
});

describe('ADR-0013 § 4: the generated module is exactly what the script writes', () => {
  it('matches the output of the script, byte for byte', () => {
    expect(read(MODULE_PATH).toString('utf8')).toBe(renderConfusablesModule(readSources(PACKAGE)));
  });

  it('comes from version 18.0.0 of UTS #39', () => {
    expect(CONFUSABLES_VERSION).toBe('18.0.0');
  });

  it('carries the copyright and permission notice of Unicode (ADR-0013 § 5)', () => {
    const notice = read(`${VENDOR_FOLDER}/LICENSE.txt`).toString('utf8').trimEnd().split('\n');
    const header = read(MODULE_PATH).toString('utf8');

    for (const line of notice) expect(header).toContain(`//${line === '' ? '' : ` ${line}`}\n`);
  });

  it('keeps the prototype of every character that a stored or reserved alias has, after NFD', () => {
    const characters = new Set([ALIAS_CHARACTERS, ...RESERVED_ALIASES].join('').normalize('NFD'));

    expect(new Set(PROTOTYPES.keys())).toEqual(characters);
  });
});

describe('ADR-0013 § 4: the prototypes of the allowed characters are pinned', () => {
  // A new version of Unicode that changes any of these changes keys that are already stored, and
  // needs a decision of the PO (ADR-0013, «Consecuencias»). Only «0», «1» and «m» have an entry in
  // the table of 18.0.0; every other character is its own prototype.
  const PINNED: Record<string, string> = {
    '0': 'O',
    '1': 'l',
    m: 'rn',
  };
  // The characters of a stored alias after NFD, and the acute accent of the reserved «anónimo».
  const OWN = [...new Set(`${ALIAS_CHARACTERS}\u0301`.normalize('NFD'))].filter(
    (character) => !(character in PINNED),
  );

  it('maps «0» to «O», «1» to «l» and «m» to «rn»', () => {
    for (const [character, prototype] of Object.entries(PINNED)) {
      expect(PROTOTYPES.get(character)).toBe(prototype);
    }
  });

  it.each(OWN)('keeps «%s» as its own prototype', (character) => {
    expect(PROTOTYPES.get(character)).toBe(character);
  });

  it('has nothing else', () => {
    expect(PROTOTYPES.size).toBe(Object.keys(PINNED).length + OWN.length);
  });
});

describe('The script refuses a table that it cannot read whole', () => {
  const ZERO = '0030 ;\t004F ;\tMA\t# ( 0 → O ) DIGIT ZERO → LATIN CAPITAL LETTER O\t# ';
  const table = (lines: readonly string[], total = lines.filter((line) => line !== '').length) =>
    ['# Version: 18.0.0', '# Date: 2026-08-06', ...lines, `# total: ${String(total)}`, ''].join(
      '\n',
    );

  it('reads each entry, its prototype and the names of both', () => {
    const parsed = parseConfusables(
      table(['006D ;\t0072 006E ;\tMA\t# ( m → rn ) LATIN SMALL LETTER M → R, N\t# ', '', ZERO]),
    );

    expect(parsed.version).toBe('18.0.0');
    expect(parsed.date).toBe('2026-08-06');
    expect([...parsed.entries]).toEqual([
      ['m', { prototype: 'rn', names: 'LATIN SMALL LETTER M → R, N' }],
      ['0', { prototype: 'O', names: 'DIGIT ZERO → LATIN CAPITAL LETTER O' }],
    ]);
  });

  it.each([
    ['without its version', table([ZERO]).replace('# Version: 18.0.0\n', '')],
    ['without its date', table([ZERO]).replace('# Date: 2026-08-06\n', '')],
    ['without its total', table([ZERO]).replace('# total: 1\n', '')],
    ['whose total does not match its entries', table([ZERO], 2)],
    ['with an entry of a type other than MA', table([ZERO.replace('MA', 'SL')])],
    ['with an entry of two fields', table(['0030 ;\t004F\t# ( 0 → O ) A → B'])],
    ['with a source of two characters', table([ZERO.replace('0030', '0030 0031')])],
    ['with a code point that is not one', table([ZERO.replace('004F', '00G0')])],
    ['with an entry without names', table(['0030 ;\t004F ;\tMA'])],
    ['with the same source twice', table([ZERO, ZERO])],
  ])('refuses a table %s', (_description, text) => {
    expect(() => parseConfusables(text)).toThrow(Error);
  });
});
