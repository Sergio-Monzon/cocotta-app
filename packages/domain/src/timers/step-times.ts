/**
 * The times that the text of a step says, for the timers of «Cocinar ahora» (ADR-0020).
 *
 * The recipe stores no time of its own: the form, the recipe and the kitchen read it here, so the
 * three always say the same. A timer that is missing is put by hand, and a wrong one burns the food,
 * so what is not understood as a whole gives nothing: here it is `NaN`, which no timer takes.
 */
import {
  AFTER_A_BARE_NUMBER,
  durationAt,
  HOUR,
  numberAt,
  PAUSES,
  TENS,
  wordAt,
  words,
} from './step-durations.js';
import type { Duration } from './step-durations.js';
import { tokensOf, withoutAccents } from './step-tokens.js';
import type { Token } from './step-tokens.js';

/** ADR-0020 § 2. */
export const LONGEST_TIMER_SECONDS = 4 * HOUR;

export interface StepTime {
  /** Where it is written, as `text.slice(start, end)`. */
  readonly start: number;
  readonly end: number;
  /** What the timer prepares: of «de 40 a 45 minutos», the 40. */
  readonly seconds: number;
  /** The other end of a range, or the same as `seconds`. */
  readonly longestSeconds: number;
}

interface Reading {
  readonly seconds: number;
  readonly longestSeconds: number;
  readonly next: number;
}

/** After one of these, what is read is only the end of a longer number. */
const HUNDREDS = words('cien ciento doscientos trescientos mil');

const DASHES = words('- – —');
const OR = words('o u');
const ARTICLES = words('los las unos unas');
/** ADR-0020 § 2: after one of these, it is not something to wait for from now on. */
const NOT_A_WAIT = words(
  'aguanta aguantan cada conserva dura duran falta faltan falte falten hace primer primera primeras primero primeros queda quedan quede queden ultima ultimas ultimo ultimos',
);
/** What can stand between one of those and its time, as in «aguanta bien hasta 4 horas». */
const FILLERS = words('aproximadamente bien como de el entre hasta la las los unas unos');
const STARTS_AND_ENDS = words('acabar comer comenzar empezar que servir terminar usar');
/** «Pasados los 20 minutos» repeats a time of before, but «pasados 20 minutos» is a new one. */
const AFTER = words(
  'cumplida cumplidas cumplido cumplidos despues pasada pasadas pasado pasados pase pasen tras transcurrida transcurridas transcurrido transcurridos',
);
const THE_SAME = words('el esa esas ese esos esta estas este estos la las los');
/** After one of these, «5 minutos antes de servir» is how long to wait, and not when to do something. */
const RESTS = words(
  'atemperar descansa descansar descanse descansen durante enfria enfriar enfrie enfrien macera macerar macere maceren marina marinar marine marinen por refrigera refrigerar refrigere refrigeren reposa reposar repose reposen templar',
);
const IN_ADVANCE = words('adelanto antelacion antemano');
const WEIGHTS = words('kg kilo medio');

/** Where the other end of a range starts, if what is at `at` joins two ends. */
function otherEndAt(tokens: readonly Token[], first: number, at: number): number | undefined {
  const word = wordAt(tokens, at);
  const between = [first - 1, first - 2].some((place) => wordAt(tokens, place) === 'entre');
  if (!(word === 'a' || OR.has(word) || DASHES.has(word) || (word === 'y' && between))) {
    return undefined;
  }
  return ARTICLES.has(wordAt(tokens, at + 1)) ? at + 2 : at + 1;
}

/** A range that goes down is not one: «1 hora o 30 minutos» are two ways of cooking. */
function rangeOf(seconds: number, longest: Duration): Reading {
  return {
    seconds: seconds < longest.seconds ? seconds : Number.NaN,
    longestSeconds: longest.seconds,
    next: longest.next,
  };
}

/** One time, or the two ends of a range: «40-45 min», «de 1 h 30 a 2 h» or «cinco minutos o seis». */
function readingAt(tokens: readonly Token[], at: number): Reading | undefined {
  const number = numberAt(tokens, at);
  if (number !== undefined) {
    const otherEnd = otherEndAt(tokens, at, number.next);
    const longest = otherEnd === undefined ? undefined : durationAt(tokens, otherEnd);
    if (longest !== undefined) return rangeOf(number.value * longest.unit, longest);
  }

  const first = durationAt(tokens, at);
  if (first === undefined) return undefined;
  const alone = { seconds: first.seconds, longestSeconds: first.seconds, next: first.next };
  const otherEnd = otherEndAt(tokens, at, first.next);
  if (otherEnd === undefined) return alone;
  const longest = durationAt(tokens, otherEnd);
  if (longest !== undefined) return rangeOf(first.seconds, longest);

  // «Cinco minutos o seis», but not the «180» of «30 minutos a 180 grados».
  const bare = numberAt(tokens, otherEnd);
  if (
    bare === undefined ||
    !OR.has(wordAt(tokens, first.next)) ||
    !AFTER_A_BARE_NUMBER.has(wordAt(tokens, bare.next)) ||
    bare.value * first.unit <= first.seconds
  ) {
    return alone;
  }
  return { ...alone, longestSeconds: bare.value * first.unit, next: bare.next };
}

/** Whether what is before says that this is only a part of a longer number, as in «1:30 min». */
function continuesNumber(tokens: readonly Token[], at: number): boolean {
  const [sign, before] = [tokens[at - 1], tokens[at - 2]];
  const word = wordAt(tokens, at - 1);
  if (sign?.value !== undefined || HUNDREDS.has(word) || TENS.has(word)) return true;
  // «De 5 en 5 minutos».
  if (word === 'en' && numberAt(tokens, at - 2) !== undefined) return true;
  return (
    before?.value !== undefined && before.end === sign?.start && sign.end === tokens[at]?.start
  );
}

/** «Pasados los 20 minutos» or «después de esa media hora», which another timer already counted. */
function repeatsTime(tokens: readonly Token[], at: number): boolean {
  if (!THE_SAME.has(wordAt(tokens, at - 1))) return false;
  return AFTER.has(wordAt(tokens, wordAt(tokens, at - 2) === 'de' ? at - 3 : at - 2));
}

/** «Deja reposar al menos 5 minutos», whatever comes next. */
function asksToRest(tokens: readonly Token[], at: number): boolean {
  let before = at - 1;
  while (FILLERS.has(wordAt(tokens, before))) before -= 1;
  if (wordAt(tokens, before) === 'menos') {
    before -= wordAt(tokens, before - 1) === 'lo' ? 3 : 2;
  }
  return RESTS.has(wordAt(tokens, before));
}

/** ADR-0020 § 2: whether it is something to wait for from now on, by the words around it. */
function isWait(tokens: readonly Token[], at: number, next: number): boolean {
  let before = at - 1;
  while (FILLERS.has(wordAt(tokens, before))) before -= 1;
  if (NOT_A_WAIT.has(wordAt(tokens, before)) || repeatsTime(tokens, at)) return false;
  // «En menos de 5 minutos», but not «al menos 5 minutos».
  if (wordAt(tokens, before) === 'menos' && wordAt(tokens, before + 1) === 'de') return false;

  const first = wordAt(tokens, next);
  const second = wordAt(tokens, next + 1);
  const third = wordAt(tokens, next + 2);
  switch (first) {
    case 'menos':
      return false;
    case 'antes':
      if (asksToRest(tokens, at)) return true;
      return !(
        // «Una hora antes de asar, …».
        PAUSES.has(wordAt(tokens, at - 1)) ||
        PAUSES.has(second) ||
        second === 'del' ||
        (second === 'de' && STARTS_AND_ENDS.has(third)) ||
        wordAt(tokens, next + 3) === 'preparacion'
      );
    case 'de':
      return !IN_ADVANCE.has(second);
    case 'por':
    case 'x':
      return second === 'cada'
        ? !(WEIGHTS.has(third) || numberAt(tokens, next + 2) !== undefined)
        : !WEIGHTS.has(second);
    default:
      return true;
  }
}

/** The times to wait for that a step says, in the order they are written. */
export function stepTimes(text: string): StepTime[] {
  const tokens = tokensOf(text);
  const times: StepTime[] = [];
  let at = 0;
  for (const [place, token] of tokens.entries()) {
    if (place < at) continue;
    const reading = readingAt(tokens, place);
    at = reading?.next ?? place + 1;
    const last = tokens[at - 1];
    if (reading === undefined || last === undefined) continue;
    const seconds = Math.round(reading.seconds);
    if (!(seconds > 0 && seconds <= LONGEST_TIMER_SECONDS)) continue;
    if (continuesNumber(tokens, place) || !isWait(tokens, place, at)) continue;
    const longestSeconds = Math.round(reading.longestSeconds);
    times.push({ start: token.start, end: last.end, seconds, longestSeconds });
  }
  return times;
}

const LAST_WORD = /(?:[\p{L}\p{M}]+|[\d½¼¾]+)$/u;
/** What comes next decides, as in «15 minutos antes de empezar» and «antes de cortar». */
const UNDECIDED = /\bantes(?:\s+de)?\s*$/iu;
const FINISHED = words('minuto minutos hora horas segundos');

/**
 * The same while someone writes. The last word does not count until something follows it, or «4 huevos»
 * would say four hours at «4 h». Only the whole name of a unit counts at once.
 */
export function stepTimesWhileWriting(text: string): StepTime[] {
  const last = LAST_WORD.exec(text);
  if (last !== null && FINISHED.has(withoutAccents(last[0]))) return stepTimes(text);
  return stepTimes(text.slice(0, last?.index).replace(UNDECIDED, ''));
}
