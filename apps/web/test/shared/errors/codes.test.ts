import { describe, expect, it } from 'vitest';

import { CodedError } from '../../../src/shared/errors/coded-error';
import { CODES } from '../../../src/shared/errors/codes';

// Every `new CodedError(...)` of the web takes its code from here, and ESLint refuses anything else
// (ADR-0008). So this object is the one place where the codes that reach Sentry are written.
describe('CODES', () => {
  it('is frozen, so that no code can be replaced while the page runs', () => {
    expect(Object.isFrozen(CODES)).toBe(true);
  });

  it('holds the codes that the web throws, each one named after itself', () => {
    expect(Object.entries(CODES)).toEqual([
      ['ACCESSIBILITY_PREFERENCES_MISSING', 'ACCESSIBILITY_PREFERENCES_MISSING'],
      ['ALLERGEN_TAG_KIND_UNKNOWN', 'ALLERGEN_TAG_KIND_UNKNOWN'],
      ['ALLERGEN_TAG_WITHOUT_ALLERGENS', 'ALLERGEN_TAG_WITHOUT_ALLERGENS'],
      ['ALLERGEN_UNKNOWN', 'ALLERGEN_UNKNOWN'],
      ['API_CONTRACT_MISMATCH', 'API_CONTRACT_MISMATCH'],
      ['API_ERROR_STATUS', 'API_ERROR_STATUS'],
      ['CHECKBOX_CHECKED_WITHOUT_ON_CHANGE', 'CHECKBOX_CHECKED_WITHOUT_ON_CHANGE'],
      ['DIALOG_CONFIRM_VARIANT_UNKNOWN', 'DIALOG_CONFIRM_VARIANT_UNKNOWN'],
      ['FORM_PAGE_TITLE_EMPTY', 'FORM_PAGE_TITLE_EMPTY'],
      ['ICON_NAME_UNKNOWN', 'ICON_NAME_UNKNOWN'],
      ['IDENTITY_SDK_START_FAILED', 'IDENTITY_SDK_START_FAILED'],
      ['IDENTITY_SDK_UNAVAILABLE', 'IDENTITY_SDK_UNAVAILABLE'],
      ['IDENTITY_TOKEN_UNAVAILABLE', 'IDENTITY_TOKEN_UNAVAILABLE'],
      ['ONBOARDING_OPTIONS_EMPTY', 'ONBOARDING_OPTIONS_EMPTY'],
      ['ONBOARDING_OPTION_UNNAMED', 'ONBOARDING_OPTION_UNNAMED'],
      ['RADIO_GROUP_EMPTY', 'RADIO_GROUP_EMPTY'],
      ['RADIO_GROUP_OPTION_UNNAMED', 'RADIO_GROUP_OPTION_UNNAMED'],
      ['ROOT_ELEMENT_MISSING', 'ROOT_ELEMENT_MISSING'],
      ['SCREEN_FOCUS_MISSING', 'SCREEN_FOCUS_MISSING'],
      ['SESSION_PROVIDER_MISSING', 'SESSION_PROVIDER_MISSING'],
      ['SPICE_LEVEL_UNKNOWN', 'SPICE_LEVEL_UNKNOWN'],
      ['STATUS_TONE_UNKNOWN', 'STATUS_TONE_UNKNOWN'],
      ['SWITCH_CHECKED_WITHOUT_ON_CHANGE', 'SWITCH_CHECKED_WITHOUT_ON_CHANGE'],
      ['TAB_BAR_HREF_MISSING', 'TAB_BAR_HREF_MISSING'],
      ['TAB_BAR_TAB_UNKNOWN', 'TAB_BAR_TAB_UNKNOWN'],
      ['TEXT_FIELD_KIND_UNKNOWN', 'TEXT_FIELD_KIND_UNKNOWN'],
      ['TEXT_FIELD_VALUE_AND_DEFAULT_VALUE', 'TEXT_FIELD_VALUE_AND_DEFAULT_VALUE'],
      ['TEXT_FIELD_VALUE_WITHOUT_ON_CHANGE', 'TEXT_FIELD_VALUE_WITHOUT_ON_CHANGE'],
      ['TOKEN_UNREADABLE', 'TOKEN_UNREADABLE'],
    ]);
  });

  it('holds only codes that a CodedError accepts', () => {
    for (const code of Object.values(CODES)) expect(new CodedError(code).code).toBe(code);
  });
});
