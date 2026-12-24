import { FormattedMessage } from 'react-intl';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { EXPLORE_LISTS, type ExploreList } from './home-blocks';
import { QuickNote } from './home-view';
import styles from './home-view.module.css';
import { RecipePagesView } from './recipe-pages-view';
import { useRecipePages } from './use-recipe-pages';

interface ExploreContainerProps {
  /** Which list the address asks for. */
  list: ExploreList;
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/** The whole of a list that the home page starts, which «Ver más» opens. */
export function ExploreContainer({ list, client, reportError }: ExploreContainerProps) {
  const { titleId, maxMinutes } = EXPLORE_LISTS[list];
  const pages = useRecipePages({ client, reportError, maxMinutes });
  return (
    <div className={styles.screen}>
      <div>
        <ScreenTitle>
          <FormattedMessage id={titleId} />
        </ScreenTitle>
        {list === 'quick' && <QuickNote />}
      </div>
      {pages.status === 'ready' && pages.recipes.length === 0 && (
        <p className={styles.lead}>
          <FormattedMessage id="explorar.vacia.titulo" />
        </p>
      )}
      <RecipePagesView pages={pages} byline />
    </div>
  );
}
