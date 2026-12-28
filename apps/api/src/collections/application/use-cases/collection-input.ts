import { parseCollection, type CollectionFields } from '@cocotta/domain';

import { CodedError } from '../../../shared/errors/coded-error.js';
import { CODES } from '../../../shared/errors/codes.js';

/** The collection to store, tidied and checked by the domain. The web shows each rule in its field. */
export function collectionToStore(fields: CollectionFields): CollectionFields {
  const result = parseCollection(fields);
  if (!result.ok) throw new CodedError(CODES.COLLECTION_INVALID);
  return result.collection;
}
