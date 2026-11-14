import { describe, expect, it } from 'vitest';

import { CODES } from '../../../src/shared/errors/codes.js';

// Every `new CodedError(...)` of the API takes its code from here, and ESLint refuses anything else
// (ADR-0008). The API throws none yet, so the object is empty until the first one.
describe('CODES', () => {
  it('is frozen, so that no code can be replaced while the API runs', () => {
    expect(Object.isFrozen(CODES)).toBe(true);
  });
});
