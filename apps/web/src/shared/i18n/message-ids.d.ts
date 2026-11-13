import type messages from './es-ES.json';

// A message id that is not in the catalog does not compile.
declare global {
  namespace FormatjsIntl {
    interface Message {
      ids: keyof typeof messages;
    }
  }
}
