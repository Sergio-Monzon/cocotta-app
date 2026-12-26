import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSession, useSessionActions } from '../../shared/session/session-provider';
import { CollectionContainer } from './collection-container';
import { PublicCollectionContainer } from './public-collection-container';

interface CollectionPageProps {
  /** The id of the collection, from the address. */
  id: string;
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/**
 * The page of a collection at `/collections/:id`, one address for everyone (ADR-0019 § 4), as the page of
 * a recipe: its owner sees their own, and anyone else the public one. Until the page knows the session it
 * shows nothing, or its owner would see it change under their eyes.
 *
 * Another collection, or another person, starts from nothing, as in `RequireSession`.
 */
export function CollectionPage({ id, client, reportError }: CollectionPageProps) {
  const { status } = useSession();
  const { accountId } = useSessionActions();
  if (status === 'unknown') return null;
  if (status === 'signed-out') {
    return (
      <PublicCollectionContainer
        key={id}
        id={id}
        client={client}
        reportError={reportError}
        signedOut
      />
    );
  }
  return (
    <CollectionContainer
      key={`${id} ${accountId() ?? ''}`}
      id={id}
      client={client}
      reportError={reportError}
    />
  );
}
