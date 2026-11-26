// Writes `src/alias/confusables.generated.ts` from the `confusables.txt` of Unicode that the
// repository keeps in `vendor/` (ADR-0013 § 4). The domain cannot read files, so the module keeps
// what the key of an alias needs: the prototype of each character of a stored alias and of the
// reserved aliases, after NFD.
//
// Command line:  pnpm --filter @cocotta/domain run confusables:generate
// Module:        the tests import it to compare its output with the module it wrote.
//
// The file is data, never code: each line is read with a strict pattern, and anything else stops
// the script, so that the module is never written from a table read in part.
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

import { ALIAS_CHARACTERS, RESERVED_ALIASES } from '../src/alias/alias-lists.ts';

/** Where the files of Unicode are, inside the package. */
export const VENDOR_FOLDER = 'vendor/unicode-18.0.0';
/** Where the module goes, inside the package. */
export const MODULE_PATH = 'src/alias/confusables.generated.ts';

/**
 * @typedef {{ prototype: string, names: string }} Confusable
 * @typedef {{ version: string, date: string, entries: Map<string, Confusable> }} ConfusablesTable
 * @typedef {{ confusables: string, license: string }} Sources
 */

/**
 * The characters of one field: code points in hexadecimal, separated by spaces.
 *
 * @param {string} field
 * @returns {string}
 */
function codePoints(field) {
  const hexes = field.trim().split(/ +/u);
  if (!hexes.every((hex) => /^[0-9A-F]{4,6}$/u.test(hex))) {
    throw new Error(`confusables.txt: «${field}» is not a list of code points.`);
  }
  return String.fromCodePoint(...hexes.map((hex) => Number.parseInt(hex, 16)));
}

/**
 * A line of the header, such as «# Version: 18.0.0».
 *
 * @param {string} text
 * @param {string} name
 * @param {RegExp} value
 * @returns {string}
 */
function header(text, name, value) {
  const match = new RegExp(`^# ${name}: (${value.source})`, 'mu').exec(text);
  if (match?.[1] === undefined) throw new Error(`confusables.txt: no «${name}» in its header.`);
  return match[1];
}

/**
 * Reads the whole table. Each entry is «source ; prototype ; MA # ( a → b ) NAME → NAME # …».
 *
 * @param {string} text
 * @returns {ConfusablesTable}
 */
export function parseConfusables(text) {
  const version = header(text, 'Version', /\d+\.\d+\.\d+/u);
  const date = header(text, 'Date', /\d{4}-\d{2}-\d{2}/u);
  const total = Number(header(text, 'total', /\d+/u));

  /** @type {Map<string, Confusable>} */
  const entries = new Map();
  for (const line of text.split('\n')) {
    if (line === '' || line.startsWith('#')) continue;
    const [data = '', comment = ''] = line.split(/#(.*)/su);
    const fields = data.split(';');
    if (fields.length !== 3 || fields[2]?.trim() !== 'MA') {
      throw new Error(`confusables.txt: «${line}» is not an entry of type MA.`);
    }
    const source = codePoints(fields[0] ?? '');
    if ([...source].length !== 1) throw new Error(`confusables.txt: «${line}» has two sources.`);
    if (entries.has(source)) throw new Error(`confusables.txt: «${line}» repeats its source.`);
    const names = /^\*? \( .+ \) (.+?)\t#/u.exec(comment)?.[1];
    if (names === undefined) throw new Error(`confusables.txt: «${line}» names nothing.`);
    entries.set(source, { prototype: codePoints(fields[1] ?? ''), names });
  }
  if (entries.size !== total) {
    throw new Error(
      `confusables.txt: ${String(entries.size)} entries, but it says ${String(total)}.`,
    );
  }
  return { version, date, entries };
}

/**
 * The characters whose prototype the key can need, in code point order: those of a stored alias
 * and those of the reserved aliases, after NFD.
 *
 * @returns {string[]}
 */
export function coveredCharacters() {
  const text = [ALIAS_CHARACTERS, ...RESERVED_ALIASES].join('').normalize('NFD');
  return [...new Set(text)].sort(
    (one, other) => (one.codePointAt(0) ?? 0) - (other.codePointAt(0) ?? 0),
  );
}

/**
 * A character as a JavaScript escape, so that a combining mark cannot hide in the module.
 *
 * @param {string} text
 * @returns {string}
 */
function escaped(text) {
  return [...text]
    .map((character) => {
      const hex = (character.codePointAt(0) ?? 0).toString(16).toUpperCase();
      return hex.length <= 4 ? `\\u${hex.padStart(4, '0')}` : `\\u{${hex}}`;
    })
    .join('');
}

/**
 * The module, byte for byte.
 *
 * @param {Sources} sources
 * @returns {string}
 */
export function renderConfusablesModule({ confusables, license }) {
  const table = parseConfusables(confusables);
  const notice = license
    .trimEnd()
    .split('\n')
    .map((line) => (line === '' ? '//' : `// ${line}`));
  const rows = coveredCharacters().map((character) => {
    const entry = table.entries.get(character);
    const prototype = entry?.prototype ?? character;
    const comment = entry === undefined ? 'no entry: its own prototype' : entry.names;
    return `  ['${escaped(character)}', '${escaped(prototype)}'], // ${comment}`;
  });

  return [
    `// Generated by \`scripts/generate-confusables.mjs\` from \`${VENDOR_FOLDER}/confusables.txt\`.`,
    '// Do not edit it: run `pnpm --filter @cocotta/domain run confusables:generate` instead. A test',
    '// of the domain fails if this file is not exactly what the script writes (ADR-0013 § 4).',
    '//',
    `// The prototypes of UTS #39 ${table.version}, from its \`confusables.txt\` of ${table.date} with ${String(table.entries.size)} entries,`,
    '// for the characters that the key of an alias can meet: those of a stored alias and those of the',
    '// reserved aliases, after NFD. A character with no entry in the table is its own prototype.',
    '//',
    '// The data comes from Unicode, under this notice:',
    '//',
    ...notice,
    '',
    '/** The version of UTS #39 that the prototypes come from. */',
    `export const CONFUSABLES_VERSION = '${table.version}';`,
    '',
    '/** Each character that the key of an alias can meet, and its prototype. */',
    'export const PROTOTYPES: ReadonlyMap<string, string> = new Map([',
    ...rows,
    ']);',
    '',
  ].join('\n');
}

/**
 * Reads both files of Unicode from the package.
 *
 * @param {string} packageFolder
 * @returns {Sources}
 */
export function readSources(packageFolder) {
  const read = (/** @type {string} */ file) =>
    readFileSync(join(packageFolder, VENDOR_FOLDER, file), 'utf8');
  return { confusables: read('confusables.txt'), license: read('LICENSE.txt') };
}

if (import.meta.main) {
  const packageFolder = join(import.meta.dirname, '..');
  writeFileSync(
    join(packageFolder, MODULE_PATH),
    renderConfusablesModule(readSources(packageFolder)),
  );
  console.log(`Wrote ${MODULE_PATH} from ${VENDOR_FOLDER}/confusables.txt.`);
}
