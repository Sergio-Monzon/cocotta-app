// The codes of the errors that the API throws (ADR-0006, ADR-0008). Each one is written here, and
// every `new CodedError(...)` takes it from here, as in `new CodedError(CODES.RECIPE_NOT_FOUND)`:
// ESLint refuses anything else, also a literal. The object is frozen, so no code can be replaced
// while the API runs, and `CODES.ANYTHING` does not compile until its code is added here.
//
// The API throws none yet. The first `CodedError` adds its code here, with the type that the web's
// copy uses (`apps/web/src/shared/errors/codes.ts`), which checks that each code is its own name.
export const CODES = Object.freeze({});
