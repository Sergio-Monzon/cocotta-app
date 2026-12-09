// The codes of the errors that the web throws (ADR-0006, ADR-0008). Each one is written here, and
// every `new CodedError(...)` takes it from here, as in `new CodedError(CODES.API_ERROR_STATUS)`:
// ESLint refuses anything else, also a literal. The object is frozen, and the compiler checks that
// each code is its own name, so a key and its code cannot drift apart.

/** Each code is the same text as its name. */
type SelfNamed<T> = { readonly [K in keyof T]: K };

const codes = {
  /** The settings sheet found no `window.cocottaAccessibility`: `public/theme.js` did not run first. */
  ACCESSIBILITY_PREFERENCES_MISSING: 'ACCESSIBILITY_PREFERENCES_MISSING',
  /**
   * `DELETE /me` answered `SIGN_IN_NOT_RECENT` right after the SDK checked the password again (c14):
   * the clocks of Google and of the API disagree by more than 5 minutes, or a bug (D-DELETERECENT).
   */
  ACCOUNT_DELETION_SIGN_IN_NOT_RECENT: 'ACCOUNT_DELETION_SIGN_IN_NOT_RECENT',
  /** `AllergenTag` received a kind that is none of «Contiene», «Sin alérgenos» and the spice. */
  ALLERGEN_TAG_KIND_UNKNOWN: 'ALLERGEN_TAG_KIND_UNKNOWN',
  /** `AllergenTag` was asked to say «Contiene:» with no allergen to name. */
  ALLERGEN_TAG_WITHOUT_ALLERGENS: 'ALLERGEN_TAG_WITHOUT_ALLERGENS',
  /** `AllergenTag` received an allergen that is not one of the 14 of Reg. (EU) 1169/2011, annex II. */
  ALLERGEN_UNKNOWN: 'ALLERGEN_UNKNOWN',
  /** The API answered with a success outside its contract, or with one that is not even JSON. */
  API_CONTRACT_MISMATCH: 'API_CONTRACT_MISMATCH',
  /** The API answered with an error status. */
  API_ERROR_STATUS: 'API_ERROR_STATUS',
  /** `Checkbox` received its state with no `onChange`, so no press could ever change it. */
  CHECKBOX_CHECKED_WITHOUT_ON_CHANGE: 'CHECKBOX_CHECKED_WITHOUT_ON_CHANGE',
  /** `Dialog` received a confirmation that is neither the primary button nor the serious one. */
  DIALOG_CONFIRM_VARIANT_UNKNOWN: 'DIALOG_CONFIRM_VARIANT_UNKNOWN',
  /** The catalog leaves empty the title of a `FormPage`, so its screen would have a nameless `h1`. */
  FORM_PAGE_TITLE_EMPTY: 'FORM_PAGE_TITLE_EMPTY',
  /** `Icon` received a name that is neither one of its Lucide icons nor one of G1's own. */
  ICON_NAME_UNKNOWN: 'ICON_NAME_UNKNOWN',
  /**
   * The link of an email no longer serves: its code expired, was used or never was one, or its
   * account was disabled or deleted since (c9). One code, whatever the reason.
   */
  IDENTITY_ACTION_CODE_REJECTED: 'IDENTITY_ACTION_CODE_REJECTED',
  /**
   * Identity Platform refused the email and the password, for whatever reason: a wrong password, an
   * email without an account, a disabled account or an empty field. One code, so that nothing can
   * tell them apart (AUTH-2).
   */
  IDENTITY_CREDENTIALS_REJECTED: 'IDENTITY_CREDENTIALS_REJECTED',
  /** Identity Platform refused the shape of the address to send a link to (c8). */
  IDENTITY_EMAIL_REJECTED: 'IDENTITY_EMAIL_REJECTED',
  /** A request of the SDK to Identity Platform never got an answer, as without network. */
  IDENTITY_NETWORK_FAILED: 'IDENTITY_NETWORK_FAILED',
  /** The password policy of Identity Platform refused the new password (c9, D-PASSWORD15). */
  IDENTITY_PASSWORD_REJECTED: 'IDENTITY_PASSWORD_REJECTED',
  /**
   * The SDK failed to check the code of a link or to set the new password (c9), for a reason that
   * is not the link, the password, the throttle or the network.
   */
  IDENTITY_PASSWORD_RESET_FAILED: 'IDENTITY_PASSWORD_RESET_FAILED',
  /**
   * The SDK failed to check the password of the person signed in again (c14), for a reason that is
   * not the password, the throttle, the network or a session that ended elsewhere.
   */
  IDENTITY_REAUTHENTICATION_FAILED: 'IDENTITY_REAUTHENTICATION_FAILED',
  /**
   * The SDK failed to ask for the link to reset the password (c8), for a reason that is not the
   * address, the throttle or the network.
   */
  IDENTITY_RESET_EMAIL_FAILED: 'IDENTITY_RESET_EMAIL_FAILED',
  /** Identity Platform stopped the requests of the password reset for a while (c8 and c9). */
  IDENTITY_RESET_THROTTLED: 'IDENTITY_RESET_THROTTLED',
  /** The Firebase SDK arrived, but refused to start with the settings of the build (ADR-0011). */
  IDENTITY_SDK_START_FAILED: 'IDENTITY_SDK_START_FAILED',
  /** The Firebase SDK never arrived, as without network, so the page cannot know the session. */
  IDENTITY_SDK_UNAVAILABLE: 'IDENTITY_SDK_UNAVAILABLE',
  /**
   * The session ended elsewhere while a screen used it: no one is signed in any more, or Identity
   * Platform says that the account was disabled or deleted, and the SDK signs out on its own.
   */
  IDENTITY_SESSION_ENDED: 'IDENTITY_SESSION_ENDED',
  /** The SDK failed to sign in for a reason that is not the credentials, the throttle or the network. */
  IDENTITY_SIGN_IN_FAILED: 'IDENTITY_SIGN_IN_FAILED',
  /** Identity Platform stopped the attempts to sign in for a while: its own throttle (D-BRUTE). */
  IDENTITY_SIGN_IN_THROTTLED: 'IDENTITY_SIGN_IN_THROTTLED',
  /** The SDK could not sign out on this device. */
  IDENTITY_SIGN_OUT_FAILED: 'IDENTITY_SIGN_OUT_FAILED',
  /** The SDK could not give the ID token of the person signed in, so the request did not leave. */
  IDENTITY_TOKEN_UNAVAILABLE: 'IDENTITY_TOKEN_UNAVAILABLE',
  /**
   * The SDK failed to apply the code of a link to verify the email (c9), for a reason that is not the
   * link or the network.
   */
  IDENTITY_VERIFICATION_CODE_FAILED: 'IDENTITY_VERIFICATION_CODE_FAILED',
  /**
   * The SDK failed to send the verification email, or to read the person again, for a reason that is
   * not the throttle, the network or the end of the session (c7).
   */
  IDENTITY_VERIFICATION_FAILED: 'IDENTITY_VERIFICATION_FAILED',
  /** Identity Platform stopped sending verification emails to the person for a while (c7). */
  IDENTITY_VERIFICATION_THROTTLED: 'IDENTITY_VERIFICATION_THROTTLED',
  /** `OnboardingOptions` received no options, so its required question had no answer. */
  ONBOARDING_OPTIONS_EMPTY: 'ONBOARDING_OPTIONS_EMPTY',
  /** An option of `OnboardingOptions` has no text in the catalog, so its radio would have no name. */
  ONBOARDING_OPTION_UNNAMED: 'ONBOARDING_OPTION_UNNAMED',
  /** `RadioGroup` received no options, so it would be a question with no answer. */
  RADIO_GROUP_EMPTY: 'RADIO_GROUP_EMPTY',
  /** An option of `RadioGroup` has no text in the catalog, so its radio would have no name. */
  RADIO_GROUP_OPTION_UNNAMED: 'RADIO_GROUP_OPTION_UNNAMED',
  /** `index.html` has no element with the id "root". */
  ROOT_ELEMENT_MISSING: 'ROOT_ELEMENT_MISSING',
  /** A `ScreenTitle` outside `ScreenFocus`, which could never know that the screen changed. */
  SCREEN_FOCUS_MISSING: 'SCREEN_FOCUS_MISSING',
  /** `useSession` outside `SessionProvider`, where nothing would ever start the session. */
  SESSION_PROVIDER_MISSING: 'SESSION_PROVIDER_MISSING',
  /**
   * The API refused a sign-up for a reason that no field of c4 can fix: a body outside its contract,
   * a zone of the device that it does not know, or a password longer than the field lets through.
   */
  SIGN_UP_REQUEST_REFUSED: 'SIGN_UP_REQUEST_REFUSED',
  /** `AllergenTag` received a level of spice that is not one of the three of G2 (D-SPICE). */
  SPICE_LEVEL_UNKNOWN: 'SPICE_LEVEL_UNKNOWN',
  /** `Status` received a tone that is not one of the four states of G1 § 3.4. */
  STATUS_TONE_UNKNOWN: 'STATUS_TONE_UNKNOWN',
  /** `Switch` received its state with no `onChange`, so no press could ever change it. */
  SWITCH_CHECKED_WITHOUT_ON_CHANGE: 'SWITCH_CHECKED_WITHOUT_ON_CHANGE',
  /** `TabBar` received no destination, or an empty one, for one of its tabs. */
  TAB_BAR_HREF_MISSING: 'TAB_BAR_HREF_MISSING',
  /** `TabBar` was told that the open tab is none of its four. */
  TAB_BAR_TAB_UNKNOWN: 'TAB_BAR_TAB_UNKNOWN',
  /** `TextField` received a kind that is none of its own, such as plain text, email or password. */
  TEXT_FIELD_KIND_UNKNOWN: 'TEXT_FIELD_KIND_UNKNOWN',
  /** `TextField` received the text that it holds and a text to start with, which cannot both rule. */
  TEXT_FIELD_VALUE_AND_DEFAULT_VALUE: 'TEXT_FIELD_VALUE_AND_DEFAULT_VALUE',
  /** `TextField` received the text that it holds with no `onChange`, so nobody could change it. */
  TEXT_FIELD_VALUE_WITHOUT_ON_CHANGE: 'TEXT_FIELD_VALUE_WITHOUT_ON_CHANGE',
  /** A G1 token that a component reads in its script, such as a duration, is missing or malformed. */
  TOKEN_UNREADABLE: 'TOKEN_UNREADABLE',
} as const;

export const CODES: SelfNamed<typeof codes> = Object.freeze(codes);
