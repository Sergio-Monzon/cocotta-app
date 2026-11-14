import type messages from './es-ES.json';

/** The id of a message of the catalog. A component that takes a text by props takes one of these. */
export type MessageId = keyof typeof messages;

// A message id that is not in the catalog does not compile.
declare global {
  namespace FormatjsIntl {
    interface Message {
      ids: MessageId;
    }
  }
}
