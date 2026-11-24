import { afterEach, describe, expect, it } from 'vitest';

import { CodedError } from '../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../src/shared/errors/codes';
import { durationToken, numberToken } from '../../../../src/shared/ui/tokens/read-token';
import { clearPageStyles, stylePage } from '../page-styles';

/** An element of the page, under the tokens of the root, as a component reads them. */
function element(): HTMLElement {
  const node = document.createElement('div');
  document.body.append(node);
  return node;
}

afterEach(() => {
  clearPageStyles();
  document.body.replaceChildren();
});

// What a component needs in its script and not in its styles, such as how long the toast lasts or
// how fast a flick closes the sheet, read from the G1 tokens that the page has.
describe('numberToken', () => {
  it('reads a token that is a number, such as motion.velocity.dismiss', () => {
    stylePage('', {}, { 'motion.velocity.dismiss': '0.5' });

    expect(numberToken(element(), '--cc-motion-velocity-dismiss')).toBe(0.5);
  });

  it.each([
    ['missing', undefined],
    ['not a number', 'fast'],
    ['empty', ' '],
  ])('fails with a coded error for a token that is %s', (_case, value) => {
    if (value !== undefined) stylePage('', {}, { 'motion.velocity.dismiss': value });

    expect(() => numberToken(element(), '--cc-motion-velocity-dismiss')).toThrow(CodedError);
    expect(() => numberToken(element(), '--cc-motion-velocity-dismiss')).toThrow(
      CODES.TOKEN_UNREADABLE,
    );
  });
});

describe('durationToken', () => {
  it.each([
    ['6000ms', 6000],
    ['6s', 6000],
    ['0.2s', 200],
    ['150ms', 150],
    // The build of the web minifies its CSS, and writes `800ms` as `.8s`, with no leading zero.
    ['.8s', 800],
    ['.26s', 260],
  ])('reads %s as %i ms', (value, ms) => {
    stylePage('', {}, { 'motion.duration.toast-min': value });

    expect(durationToken(element(), '--cc-motion-duration-toast-min')).toBe(ms);
  });

  it.each([
    ['missing', undefined],
    ['without its unit', '6000'],
    ['in another unit', '6min'],
    ['a dot with no digits', '.s'],
    ['a number that ends in a dot', '8.s'],
  ])('fails with a coded error for a duration that is %s', (_case, value) => {
    if (value !== undefined) stylePage('', {}, { 'motion.duration.toast-min': value });

    expect(() => durationToken(element(), '--cc-motion-duration-toast-min')).toThrow(CodedError);
    expect(() => durationToken(element(), '--cc-motion-duration-toast-min')).toThrow(
      CODES.TOKEN_UNREADABLE,
    );
  });
});
