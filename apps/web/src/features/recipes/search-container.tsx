import { useEffect, useState } from 'react';
import { useLocation } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useSession, useSessionActions } from '../../shared/session/session-provider';
import { SEARCH_PATH } from './recipe-routes';
import { searchedBy, searchFrom, searchState, type RecipeSearch } from './recipe-search';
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
 * The search of an account is only for that account: anyone else starts with none. Until the page knows
 * who is there, it asks for nothing, so that no recipe that they leave out shows up.
 */
export function SearchContainer(props: SearchContainerProps) {
  const { status } = useSession();
  const accountId = useSessionActions().accountId();
  const entry = useHistoryState<unknown>();
  const owner = searchedBy(entry);
  const unowned = typeof entry === 'object' && entry !== null && owner === undefined;

  // A search is of the account that is there: the one that made it or, if it was made without a session,
  // the first one that signs in, as it is the same person.
  useEffect(() => {
    if (!unowned || accountId === undefined) return;
    window.history.replaceState({ ...Object(entry), searchedBy: accountId }, '');
  }, [unowned, accountId, entry]);

  // Another person gets the screen from its start, also what was not sent yet.
  const [person, setPerson] = useState({ accountId, others: 0 });
  if (person.accountId !== accountId) {
    setPerson({ accountId, others: person.others + (person.accountId === undefined ? 0 : 1) });
  }

  if (owner !== undefined && status === 'unknown') return null;
  const theirs = owner === undefined || owner === accountId;
  return <Search key={person.others} {...props} search={theirs ? searchFrom(entry) : {}} />;
}

interface SearchProps extends SearchContainerProps {
  search: RecipeSearch;
}

function Search({ client, reportError, search }: SearchProps) {
  const [, navigate] = useLocation();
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
