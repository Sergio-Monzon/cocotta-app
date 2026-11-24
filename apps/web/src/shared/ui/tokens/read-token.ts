// A few values of G1 rule what a component does in its script, not only how it looks: how long the
// toast lasts, or how fast a flick closes the sheet. They are read from the tokens that the page
// has, as `getComputedStyle` gives them for an element, so that they are never written twice.
import { CodedError } from '../../errors/coded-error';
import { CODES } from '../../errors/codes';

/** A G1 token as the page has it for an element, by the name of its variable. */
function valueOf(element: Element, name: string): string {
  return getComputedStyle(element).getPropertyValue(name).trim();
}

/**
 * A G1 token that is a number with no unit, such as `motion.velocity.dismiss` (0.5, in px/ms). One
 * that is missing or is not a number throws `TOKEN_UNREADABLE`.
 */
export function numberToken(element: Element, name: string): number {
  const value = valueOf(element, name);
  const number = Number(value);
  if (value === '' || !Number.isFinite(number)) throw new CodedError(CODES.TOKEN_UNREADABLE);
  return number;
}

/**
 * A G1 duration in milliseconds, such as `motion.duration.toast-min`, which the tokens write as
 * `6000ms`, and the minified build of the web may write as `6s`, or `800ms` as `.8s`, with no
 * leading zero. One that is missing or is not in `ms` or `s` throws `TOKEN_UNREADABLE`.
 */
export function durationToken(element: Element, name: string): number {
  const match = /^(\d*\.?\d+)(ms|s)$/.exec(valueOf(element, name));
  if (match === null) throw new CodedError(CODES.TOKEN_UNREADABLE);
  const [, amount, unit] = match;
  return Number(amount) * (unit === 's' ? 1000 : 1);
}
