// The codes of the errors that the web throws (ADR-0006, ADR-0008). Each one is written here, and
// every `new CodedError(...)` takes it from here, as in `new CodedError(CODES.API_ERROR_STATUS)`:
// ESLint refuses anything else, also a literal. The object is frozen, and the compiler checks that
// each code is its own name, so a key and its code cannot drift apart.

/** Each code is the same text as its name. */
type SelfNamed<T> = { readonly [K in keyof T]: K };

const codes = {
  /** The API answered with a success outside its contract, or with one that is not even JSON. */
  API_CONTRACT_MISMATCH: 'API_CONTRACT_MISMATCH',
  /** The API answered with an error status. */
  API_ERROR_STATUS: 'API_ERROR_STATUS',
  /** `Icon` received a name that is neither one of its Lucide icons nor one of G1's own. */
  ICON_NAME_UNKNOWN: 'ICON_NAME_UNKNOWN',
  /** `index.html` has no element with the id "root". */
  ROOT_ELEMENT_MISSING: 'ROOT_ELEMENT_MISSING',
  /** `Status` received a tone that is not one of the four states of G1 § 3.4. */
  STATUS_TONE_UNKNOWN: 'STATUS_TONE_UNKNOWN',
  /** `TextField` received the text that it holds and a text to start with, which cannot both rule. */
  TEXT_FIELD_VALUE_AND_DEFAULT_VALUE: 'TEXT_FIELD_VALUE_AND_DEFAULT_VALUE',
  /** `TextField` received the text that it holds with no `onChange`, so nobody could change it. */
  TEXT_FIELD_VALUE_WITHOUT_ON_CHANGE: 'TEXT_FIELD_VALUE_WITHOUT_ON_CHANGE',
} as const;

export const CODES: SelfNamed<typeof codes> = Object.freeze(codes);
