/**
 * The times that the text of a step says, for the timers of «Cocinar ahora» (ADR-0020).
 *
 * The recipe stores no time of its own: the form, the recipe and the kitchen read it here, so the
 * three always say the same. A timer that is missing is put by hand, and a wrong one burns the food,
 * so what is not understood as a whole gives nothing: here it is `NaN`, which no timer takes.
 */
import { durationAt, HOUR } from './step-durations.js';
import { tokensOf } from './step-tokens.js';

/** ADR-0020 § 2. */
export const LONGEST_TIMER_SECONDS = 4 * HOUR;

export interface StepTime {
  /** Where it is written, as `text.slice(start, end)`. */
  readonly start: number;
  readonly end: number;
  readonly seconds: number;
}

/** The times that a step says, in the order they are written. */
export function stepTimes(text: string): StepTime[] {
  const tokens = tokensOf(text);
  const times: StepTime[] = [];
  let at = 0;
  for (const [place, token] of tokens.entries()) {
    if (place < at) continue;
    const duration = durationAt(tokens, place);
    at = duration?.next ?? place + 1;
    const last = tokens[at - 1];
    if (duration === undefined || last === undefined) continue;
    const seconds = Math.round(duration.seconds);
    if (!(seconds > 0 && seconds <= LONGEST_TIMER_SECONDS)) continue;
    times.push({ start: token.start, end: last.end, seconds });
  }
  return times;
}
