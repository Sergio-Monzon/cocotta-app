import { FormattedMessage, useIntl, type IntlShape } from 'react-intl';

import { waitValues } from '../recipes/wait-values';
import type { CollectionFailure } from './collections';

/** Several collections by their names, such as «A», «B» y «C». */
export function namesOf(intl: IntlShape, names: readonly string[]): string {
  return intl.formatList(
    names.map((name) => `«${name}»`),
    { type: 'conjunction' },
  );
}

/** Why something was not done with a collection, and when it can be, if the API said it. */
export function FailureMessage({
  failure: { errorId, retryAfter, gone = [] },
}: {
  failure: CollectionFailure;
}) {
  const intl = useIntl();
  return (
    <FormattedMessage
      id={errorId}
      values={{ ...waitValues(retryAfter), n: gone.length, cuales: namesOf(intl, gone) }}
    />
  );
}
