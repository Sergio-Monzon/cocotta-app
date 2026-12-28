import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSession, useSessionActions } from '../../shared/session/session-provider';
import { PublicRecipeContainer } from './public-recipe-container';
import { RecipeContainer } from './recipe-container';

interface RecipePageProps {
  /** The id of the recipe, from the address. */
  id: string;
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/**
 * The page of a recipe at `/recipes/:id`, one address for everyone (ADR-0018 § 7), so that whoever wrote
 * it can copy it from the bar: its author sees their own, and anyone else the public one. Until the page
 * knows the session it shows nothing, or its author would see it change under their eyes.
 *
 * Another recipe, or another person, starts from nothing, as in `RequireSession`.
 */
export function RecipePage({ id, client, reportError }: RecipePageProps) {
  const { status } = useSession();
  const { accountId } = useSessionActions();
  if (status === 'unknown') return null;
  if (status === 'signed-out') {
    return (
      <PublicRecipeContainer key={id} id={id} client={client} reportError={reportError} signedOut />
    );
  }
  return (
    <RecipeContainer
      key={`${id} ${accountId() ?? ''}`}
      id={id}
      client={client}
      reportError={reportError}
      accountId={accountId}
    />
  );
}
