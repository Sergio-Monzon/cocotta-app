import { useLayoutEffect, useRef } from 'react';
import { FormattedMessage } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { Status } from '../../shared/ui/molecules/status/status';
import { RecipeCards } from './recipe-card';
import styles from './recipe-pages-view.module.css';
import type { RecipePages } from './use-recipe-pages';

interface RecipePagesViewProps {
  pages: RecipePages;
  /** Whether each card says who published it. */
  byline: boolean;
}

/**
 * A list of public recipes with what it takes to bring more of them. The new ones go after the ones that
 * were there, and the first of them takes the focus, which was on a button that may be gone.
 */
export function RecipePagesView({
  pages: { recipes, status, onMore, onRetry },
  byline,
}: RecipePagesViewProps) {
  const list = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = recipes.length;
    if (before > 0 && recipes.length > before) list.current?.querySelectorAll('a')[before]?.focus();
  }, [recipes.length]);
  const loading = status === 'loading';
  return (
    <div ref={list} className={styles.pages}>
      {recipes.length > 0 && <RecipeCards recipes={recipes} byline={byline} />}
      {/* Its live region is on the page before the message goes in, so that it is announced. */}
      <div className={status === 'ready' ? undefined : styles.item}>
        <Status tone={status === 'failed' ? 'error' : 'info'}>
          {status !== 'ready' && (
            <FormattedMessage id={loading ? 'explorar.cargando' : 'explorar.error'} />
          )}
        </Status>
      </div>
      {status === 'failed' && (
        <div className={styles.item}>
          <Button variant="secondary" labelId="comun.reintentar" onClick={onRetry} />
        </div>
      )}
      {onMore !== undefined && (
        <div className={styles.item}>
          <Button
            variant="secondary"
            labelId="explorar.ver_mas"
            inactive={loading}
            onClick={onMore}
          />
        </div>
      )}
    </div>
  );
}
