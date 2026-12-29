/** The words, numbers and signs of the text of a step, for `step-times.ts`. */
import { normalizeText } from '../text/normalize.js';

export interface Token {
  /** Without capitals or accents. */
  readonly text: string;
  /** Only if it is written with digits, and `NaN` if it is not clear which number it is. */
  readonly value: number | undefined;
  /** Its place in the text, as `text.slice(start, end)`. */
  readonly start: number;
  readonly end: number;
}

const TOKEN = /[\p{L}\p{M}]+|\d+\/\d+|\d+(?:[.,'’′]\d+)?|\S/gu;

export const FRACTIONS: ReadonlyMap<string, number> = new Map([
  ['½', 0.5],
  ['¼', 0.25],
  ['¾', 0.75],
  ['1/2', 0.5],
  ['1/4', 0.25],
  ['3/4', 0.75],
]);

/** «2,5» is two and a half, but «10,15» could also be ten and fifteen. */
const CLEAR_NUMBER = /^(\d+)(?:[.,'’′](\d|25|50|75))?$/u;

function valueOf(written: string): number | undefined {
  if (!/^[\d½¼¾]/u.test(written)) return undefined;
  const [, whole, decimals = '0'] = CLEAR_NUMBER.exec(written) ?? [];
  return whole === undefined
    ? (FRACTIONS.get(written) ?? Number.NaN)
    : Number(`${whole}.${decimals}`);
}

export function withoutAccents(written: string): string {
  return normalizeText(written, 'NFD')
    .replace(/\p{M}+/gu, '')
    .toLowerCase();
}

export function tokensOf(text: string): Token[] {
  return [...text.matchAll(TOKEN)].map(({ 0: written, index }) => ({
    text: withoutAccents(written),
    value: valueOf(written),
    start: index,
    end: index + written.length,
  }));
}
