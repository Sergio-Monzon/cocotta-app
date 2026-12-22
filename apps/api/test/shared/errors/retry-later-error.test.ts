import { describe, expect, it } from 'vitest';

import { codeOf, CodedError } from '../../../src/shared/errors/coded-error.js';
import { CODES } from '../../../src/shared/errors/codes.js';
import { RetryLaterError } from '../../../src/shared/errors/retry-later-error.js';

describe('a refusal that works later', () => {
  it('is a coded error whose message is only its code', () => {
    const error = new RetryLaterError(CODES.REQUESTS_TOO_FAST, 60);
    expect(error).toBeInstanceOf(CodedError);
    expect(error.message).toBe('REQUESTS_TOO_FAST');
    expect(codeOf(error)).toBe('REQUESTS_TOO_FAST');
  });

  it('waits whole seconds, and at least one', () => {
    expect(new RetryLaterError(CODES.RECIPES_DAILY_FULL, 90.2).seconds).toBe(91);
    expect(new RetryLaterError(CODES.RECIPES_DAILY_FULL, 0).seconds).toBe(1);
    expect(new RetryLaterError(CODES.RECIPES_DAILY_FULL, -5).seconds).toBe(1);
  });
});
