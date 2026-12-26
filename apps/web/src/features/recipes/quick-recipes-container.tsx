import { FormattedMessage } from 'react-intl';

import type { ApiClient } from '../../shared/api/client';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { HOME_RECIPES_TEXTS } from './home-view';
import styles from './home-view.module.css';
import { QUICK_MINUTES } from './recipe-routes';
import { RecipePagesView } from './recipe-pages-view';
import { useRecipePages } from './use-recipe-pages';

interface QuickRecipesContainerProps {
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
}

/** «Recetas rápidas», which Explorar offers to whoever cooks every day (D-EXPLORETABS). */
export function QuickRecipesContainer({ client, reportError }: QuickRecipesContainerProps) {
  const pages = useRecipePages({ client, reportError, maxMinutes: QUICK_MINUTES });
  return (
    <div className={styles.screen}>
      <div>
        <ScreenTitle>
          <FormattedMessage id="explorar.rapidas" />
        </ScreenTitle>
        <p className={styles.note}>
          <FormattedMessage id="explorar.rapidas.ayuda" values={{ n: QUICK_MINUTES }} />
        </p>
      </div>
      {pages.status === 'ready' && pages.recipes.length === 0 && (
        <p className={styles.lead}>
          <FormattedMessage id="explorar.vacia.titulo" />
        </p>
      )}
      <RecipePagesView pages={pages} byline texts={HOME_RECIPES_TEXTS} />
    </div>
  );
}
