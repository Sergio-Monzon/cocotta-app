/** One duration as a person writes it, for `step-times.ts`: «40 minutos», «1 h 30» or «hora y media». */
import { FRACTIONS } from './step-tokens.js';
import type { Token } from './step-tokens.js';

const MINUTE = 60;
export const HOUR = 60 * MINUTE;
const QUARTER = HOUR / 4;

/** A number read from one token on, up to `next`, which is not part of it. */
interface Amount {
  readonly value: number;
  readonly next: number;
}

export interface Duration {
  readonly seconds: number;
  /** The seconds of its unit, which is also that of the «seis» of «cinco minutos o seis». */
  readonly unit: number;
  readonly next: number;
}

export const words = (list: string): ReadonlySet<string> => new Set(list.split(' '));
/** The same, and the end of the text, which `wordAt` gives as an empty word. */
const wordsOrEnd = (list: string): ReadonlySet<string> => new Set([...list.split(' '), '']);

// The units also as many people write them, such as «ora» or «minutitos». «Segundo» is not one of them:
// nobody waits for one second, and it is also the second of a list, as in «un segundo plato».
const HOURS = words('hora horas horita horitas ora oras orita oritas h hr hrs hs');
const MINUTES = words('minuto minutos minutito minutitos minutillo minutillos min mins');
const SECONDS = words('segundos seg segs sg s');
/** The only ones that say a time with no number before them, as in «hora y media». */
const ALONE = words('hora horita ora orita minuto');
const QUOTES = words("' ’ ′");

const NUMBERS: ReadonlyMap<string, number> = new Map([
  ...'cero un dos tres cuatro cinco seis siete ocho nueve diez once doce trece catorce quince dieciseis diecisiete dieciocho diecinueve veinte veintiun veintidos veintitres veinticuatro veinticinco veintiseis veintisiete veintiocho veintinueve'
    .split(' ')
    .map((word, value) => [word, value] as const),
  ['uno', 1],
  ['una', 1],
]);
export const TENS: ReadonlyMap<string, number> = new Map([
  ['treinta', 30],
  ['cuarenta', 40],
  ['cincuenta', 50],
  ['sesenta', 60],
  ['setenta', 70],
  ['ochenta', 80],
  ['noventa', 90],
]);
const QUARTERS = words('cuarto cuartos cuartito');
/** «Media» and «medio» are part of the time, unless they measure one of these. */
const MEASURED = words(
  'cebolla copa cucharada cucharadita docena kg kilo l limon litro naranja pimiento taza vaso',
);

/** The end of the text, a pause or a word that shows that «diez» counts minutes in «una hora y diez». */
export const AFTER_A_BARE_NUMBER = wordsOrEnd(
  '. , ; : ( ) - – — ! ? … a al antes con cubierta cubierto desde durante en hasta mas mientras o para por que segun si sin tapada tapado u y',
);
export const PAUSES = wordsOrEnd('. , ; : ( )');

/** What is written at a place, or nothing before the first token and after the last. */
export function wordAt(tokens: readonly Token[], at: number): string {
  return tokens[at]?.text ?? '';
}

export function numberAt(tokens: readonly Token[], at: number): Amount | undefined {
  const word = wordAt(tokens, at);
  const digits = tokens[at]?.value;
  if (digits !== undefined) {
    const fraction = FRACTIONS.get(wordAt(tokens, at + 1));
    return fraction === undefined
      ? { value: digits, next: at + 1 }
      : { value: digits + fraction, next: at + 2 };
  }
  const tens = TENS.get(word);
  if (tens !== undefined) {
    const ones = wordAt(tokens, at + 1) === 'y' ? NUMBERS.get(wordAt(tokens, at + 2)) : undefined;
    return ones !== undefined && ones < 10
      ? { value: tens + ones, next: at + 3 }
      : { value: tens, next: at + 1 };
  }
  const value = NUMBERS.get(word);
  return value === undefined ? undefined : { value, next: at + 1 };
}

function unitAt(tokens: readonly Token[], at: number): number | undefined {
  const word = wordAt(tokens, at);
  if (HOURS.has(word)) return HOUR;
  if (MINUTES.has(word)) return MINUTE;
  if (SECONDS.has(word)) return 1;
  // Two together are seconds for some and inches for others.
  return QUOTES.has(word) && !QUOTES.has(wordAt(tokens, at + 1)) ? MINUTE : undefined;
}

/** «Un cuarto» or «tres cuartos», with or without «de hora», after «una hora y». */
function quartersAt(tokens: readonly Token[], at: number): Amount | undefined {
  const count = numberAt(tokens, at) ?? { value: 1, next: at };
  if (!QUARTERS.has(wordAt(tokens, count.next))) return undefined;
  const value = count.value * QUARTER;
  if (wordAt(tokens, count.next + 1) !== 'de') return { value, next: count.next + 1 };
  return HOURS.has(wordAt(tokens, count.next + 2)) ? { value, next: count.next + 3 } : undefined;
}

/** The «y media», «y diez» or «30 min» that a number of hours carries, in seconds. */
function afterHours(tokens: readonly Token[], at: number): Amount | undefined {
  const joined = wordAt(tokens, at) === 'y';
  const from = joined ? at + 1 : at;
  if (joined) {
    const [word, following] = [wordAt(tokens, from), wordAt(tokens, from + 1)];
    if (word === 'pico') return { value: 0, next: from + 1 };
    if (word === 'media' && !HOURS.has(following) && !MEASURED.has(following)) {
      return { value: HOUR / 2, next: from + 1 };
    }
    const quarters = quartersAt(tokens, from);
    if (quarters !== undefined) return quarters;
  }

  const minutes = numberAt(tokens, from);
  if (minutes === undefined || !(minutes.value < 60)) return undefined;
  const value = minutes.value * MINUTE;
  const unit = wordAt(tokens, minutes.next) === 'm' ? MINUTE : unitAt(tokens, minutes.next);
  if (unit === MINUTE) return { value, next: minutes.next + 1 };
  // «1 hora y 2 horas más», or «1 hora y una vez fría».
  if (unit !== undefined) return undefined;
  if (AFTER_A_BARE_NUMBER.has(wordAt(tokens, minutes.next))) return { value, next: minutes.next };
  if (minutes.value === 1) return undefined;

  // «1 h 30 huevos»: nobody knows, so nothing up to the next pause counts.
  let next = minutes.next;
  while (!PAUSES.has(wordAt(tokens, next))) next += 1;
  return { value: Number.NaN, next };
}

/** The «y medio» or «y 30 segundos» that a number of minutes carries, in seconds. */
function afterMinutes(tokens: readonly Token[], at: number): Amount | undefined {
  const joined = wordAt(tokens, at) === 'y';
  const from = joined ? at + 1 : at;
  if (joined && wordAt(tokens, from) === 'medio' && !MEASURED.has(wordAt(tokens, from + 1))) {
    return { value: MINUTE / 2, next: from + 1 };
  }
  const seconds = numberAt(tokens, from);
  return seconds !== undefined && unitAt(tokens, seconds.next) === 1
    ? { value: seconds.value, next: seconds.next + 1 }
    : undefined;
}

/** «40 minutos», «1 h 30», «media hora», «tres cuartos de hora» or «un par de minutos». */
export function durationAt(tokens: readonly Token[], at: number): Duration | undefined {
  const word = wordAt(tokens, at);
  if (word === 'media' && HOURS.has(wordAt(tokens, at + 1))) {
    const next = wordAt(tokens, at + 2) === 'larga' ? at + 3 : at + 2;
    return { seconds: HOUR / 2, unit: HOUR, next };
  }
  if (word === 'medio' && MINUTES.has(wordAt(tokens, at + 1))) {
    return { seconds: MINUTE / 2, unit: MINUTE, next: at + 2 };
  }

  const number = numberAt(tokens, at);
  const { value: count, next: named } = number ?? { value: 1, next: at };
  if (wordAt(tokens, named + 1) === 'de') {
    const unit = unitAt(tokens, named + 2);
    if (wordAt(tokens, named) === 'par' && unit !== undefined) {
      return { seconds: count * 2 * unit, unit, next: named + 3 };
    }
    if (QUARTERS.has(wordAt(tokens, named)) && unit === HOUR) {
      return { seconds: count * QUARTER, unit: QUARTER, next: named + 3 };
    }
  }

  const minutes = tokens[named + 1]?.value;
  if (
    wordAt(tokens, named) === ':' &&
    minutes !== undefined &&
    HOURS.has(wordAt(tokens, named + 2))
  ) {
    return { seconds: count * HOUR + minutes * MINUTE, unit: HOUR, next: named + 3 };
  }

  if (number === undefined && !(ALONE.has(word) && wordAt(tokens, at + 1) === 'y'))
    return undefined;
  // «3/4 de hora».
  const unitPlace = count < 1 && wordAt(tokens, named) === 'de' ? named + 1 : named;
  const unit = unitAt(tokens, unitPlace);
  if (unit === undefined) return undefined;
  const readRest = unit === HOUR ? afterHours : afterMinutes;
  const rest = unit === 1 ? undefined : readRest(tokens, unitPlace + 1);
  if (rest === undefined) {
    return number === undefined ? undefined : { seconds: count * unit, unit, next: unitPlace + 1 };
  }
  return { seconds: count * unit + rest.value, unit, next: rest.next };
}
