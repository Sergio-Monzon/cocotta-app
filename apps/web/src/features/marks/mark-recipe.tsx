import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { MarkView } from './mark-view';
import { useRecipeMark } from './use-recipe-mark';

interface MarkRecipeProps {
  recipeId: string;
  title: string;
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/** Marking a recipe as cooked, for whoever is signed in, at the end of its page (S6 of M5). */
export function MarkRecipe({ recipeId, title, client, reportError }: MarkRecipeProps) {
  const { mark, sending, errorId, onMark, onWithdraw } = useRecipeMark({
    recipeId,
    client,
    reportError,
  });
  return (
    <MarkView
      title={title}
      mark={mark}
      sending={sending}
      errorId={errorId}
      onMark={onMark}
      onWithdraw={onWithdraw}
    />
  );
}
