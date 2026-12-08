import { afterEach, describe, expect, it } from 'vitest';

import {
  ALIAS_SIGIL,
  CHANGE_ALIAS_PATH,
  clearChangeAliasOpenedFromSettings,
  clearSavedAlias,
  handOverSavedAlias,
  markChangeAliasOpenedFromSettings,
  peekSavedAlias,
  wasChangeAliasOpenedFromSettings,
} from '../../../src/features/change-alias/alias-state';

// What c10 and c11 hand each other in memory (G2 § 15): the mark that c11 was opened from Ajustes and
// the alias just saved. In memory and never in the address, the history or the storage (ADR-0012).
describe('what c10 and c11 hand each other', () => {
  afterEach(() => {
    clearChangeAliasOpenedFromSettings();
    clearSavedAlias();
  });

  it('carries the alias from c11 to c10 until it is cleared', () => {
    expect(peekSavedAlias()).toBeUndefined();

    handOverSavedAlias('marta');
    expect(peekSavedAlias()).toBe('marta');

    clearSavedAlias();
    expect(peekSavedAlias()).toBeUndefined();
  });

  it('marks that c11 was opened from Ajustes until it is cleared', () => {
    expect(wasChangeAliasOpenedFromSettings()).toBe(false);

    markChangeAliasOpenedFromSettings();
    expect(wasChangeAliasOpenedFromSettings()).toBe(true);

    clearChangeAliasOpenedFromSettings();
    expect(wasChangeAliasOpenedFromSettings()).toBe(false);
  });

  it('knows the address of c11 and the sign of the alias', () => {
    expect(CHANGE_ALIAS_PATH).toBe('/settings/alias');
    expect(ALIAS_SIGIL).toBe('@');
  });
});
