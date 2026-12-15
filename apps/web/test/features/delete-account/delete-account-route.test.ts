import { describe, expect, it } from 'vitest';

import {
  CONFIRM_DELETION_PATH,
  confirmationOrigin,
  confirmationState,
  DELETE_ACCOUNT_PATH,
  DELETION_FROM_SETTINGS_STATE,
  openedFromSettings,
} from '../../../src/features/delete-account/delete-account-route';
import { ACCOUNT_DELETED_STATE } from '../../../src/features/sign-in/return-path';

// The addresses of c13 and c14 (ADR-0012), and the marks that their entries of the history carry, so
// that «Volver» and «Cancelar» return to the entry of Ajustes instead of adding another one.
describe('the route of deleting the account', () => {
  it('puts c13 and c14 under Ajustes', () => {
    expect(DELETE_ACCOUNT_PATH).toBe('/settings/delete-account');
    expect(CONFIRM_DELETION_PATH).toBe('/settings/delete-account/confirm');
  });

  describe('c13, opened from Ajustes', () => {
    it('knows it from the mark of its entry', () => {
      expect(openedFromSettings(DELETION_FROM_SETTINGS_STATE)).toBe(true);
    });

    it.each([
      ['no state', null],
      ['another mark', ACCOUNT_DELETED_STATE],
      ['the mark of c14', confirmationState(true)],
      ['something else', 'deletion-from-settings'],
      ['an object without the mark', { other: 'deletion-from-settings' }],
    ])('does not know it from %s', (_name, state) => {
      expect(openedFromSettings(state)).toBe(false);
    });
  });

  describe('c14, opened from c13', () => {
    it('knows that Ajustes is before c13 when c13 was opened from it', () => {
      expect(confirmationOrigin(confirmationState(true))).toBe('settings');
    });

    it('knows that only c13 is before it when c13 was opened another way', () => {
      expect(confirmationOrigin(confirmationState(false))).toBe('deletion');
    });

    it.each([
      ['no state', null],
      ['the mark of c13', DELETION_FROM_SETTINGS_STATE],
      ['another mark', ACCOUNT_DELETED_STATE],
      ['something else', 'deletion-confirmation'],
    ])('knows nothing from %s: it was not opened from c13', (_name, state) => {
      expect(confirmationOrigin(state)).toBeUndefined();
    });
  });

  it('carries nothing about a person, only its mark', () => {
    expect(Object.keys(DELETION_FROM_SETTINGS_STATE)).toEqual(['cocotta']);
    expect(Object.keys(confirmationState(true))).toEqual(['cocotta']);
    expect(Object.keys(confirmationState(false))).toEqual(['cocotta']);
  });
});
