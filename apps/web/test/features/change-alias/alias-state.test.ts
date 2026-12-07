import { describe, expect, it } from 'vitest';

import {
  ALIAS_SIGIL,
  CHANGE_ALIAS_PATH,
  aliasChangedFrom,
  aliasChangedState,
} from '../../../src/features/change-alias/alias-state';

// The state of the history with which c10 opens after c11 saved the alias, so that c10 says «Hecho:»
// (G2 § 15). In the history and never in the address (ADR-0012).
describe('aliasChangedState and aliasChangedFrom', () => {
  it('carries the alias from c11 to c10', () => {
    expect(aliasChangedFrom(aliasChangedState('marta'))).toBe('marta');
  });

  it.each([
    ['nothing', null],
    ['text', 'marta'],
    ['another state', { cocotta: 'signed-out' }],
    ['no alias', { cocotta: 'alias-changed' }],
    ['an empty alias', { cocotta: 'alias-changed', alias: '' }],
    ['an alias that is not text', { cocotta: 'alias-changed', alias: 3 }],
  ])('reads nothing from %s', (_name, state) => {
    expect(aliasChangedFrom(state)).toBeUndefined();
  });

  it('knows the address of c11 and the sign of the alias', () => {
    expect(CHANGE_ALIAS_PATH).toBe('/settings/alias');
    expect(ALIAS_SIGIL).toBe('@');
  });
});
