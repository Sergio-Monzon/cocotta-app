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
  /** `index.html` has no element with the id "root". */
  ROOT_ELEMENT_MISSING: 'ROOT_ELEMENT_MISSING',
} as const;

export const CODES: SelfNamed<typeof codes> = Object.freeze(codes);
