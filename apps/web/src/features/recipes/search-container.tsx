import { useState } from 'react';
import { useLocation } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { SEARCH_PATH } from './recipe-routes';
import { searchFrom, searchState } from './recipe-search';
import { SearchView } from './search-view';
import { useRecipePages } from './use-recipe-pages';

interface SearchContainerProps {
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/**
 * «Buscar» (b1 to b8 of M4), with a session or without it. What it searches is always what its entry of
 * the history says, so what the screen shows and what comes back with «Atrás» can never be different.
 */
export function SearchContainer({ client, reportError }: SearchContainerProps) {
  const [, navigate] = useLocation();
  const search = searchFrom(useHistoryState<unknown>());
  const [attempt, setAttempt] = useState(0);
  const pages = useRecipePages({ client, reportError, search, attempt });
  return (
    <SearchView
      search={search}
      pages={pages}
      onSearch={(next) => {
        navigate(SEARCH_PATH, { replace: true, state: searchState(next) });
        setAttempt((count) => count + 1);
      }}
    />
  );
}
