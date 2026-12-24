import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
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
  /** The screen says itself that the first recipes are on their way, so this does not say it too. */
  waitingSaid?: boolean;
  /** What takes the focus of «Reintentar» once it works, instead of the title of the screen. */
  afterRetry?: RefObject<HTMLElement | null> | undefined;
}

/**
 * A list of public recipes with what it takes to bring more of them. The new ones go after the ones that
 * were there, and the first of them takes the focus, which was on a button that may be gone.
 */
export function RecipePagesView({
  pages: { recipes, status, onMore, onRetry },
  byline,
  waitingSaid = false,
  afterRetry,
}: RecipePagesViewProps) {
  const list = useRef<HTMLDivElement>(null);
  const shown = useRef(0);
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = recipes.length;
    if (before > 0 && recipes.length > before) list.current?.querySelectorAll('a')[before]?.focus();
  }, [recipes.length]);
  const [retrying, setRetrying] = useState(false);
  const loading = status === 'loading';
  // The button stays, inactive, while it tries again: whoever pressed it with the keyboard is on it.
  const retry = status === 'failed' || (loading && retrying);
  const silent = status === 'ready' || (loading && waitingSaid && recipes.length === 0);
  return (
    <div ref={list} className={styles.pages}>
      {recipes.length > 0 && <RecipeCards recipes={recipes} byline={byline} />}
      {/* Its live region is on the page before the message goes in, so that it is announced. */}
      <div className={silent ? undefined : styles.item}>
        <Status tone={status === 'failed' ? 'error' : 'info'}>
          {!silent && <FormattedMessage id={loading ? 'explorar.cargando' : 'explorar.error'} />}
        </Status>
      </div>
      {retry && (
        <div className={styles.item}>
          <RetryButton
            inactive={loading}
            next={afterRetry}
            onClick={() => {
              setRetrying(true);
              onRetry();
            }}
          />
        </div>
      )}
      {onMore !== undefined && !retry && (
        <div className={styles.item}>
          <Button
            variant="secondary"
            labelId="explorar.ver_mas"
            inactive={loading}
            onClick={() => {
              setRetrying(false);
              onMore();
            }}
          />
        </div>
      )}
    </div>
  );
}

interface RetryButtonProps {
  inactive: boolean;
  next?: RefObject<HTMLElement | null> | undefined;
  onClick: () => void;
}

/**
 * «Reintentar», which goes away once the recipes arrive. If the focus is on it then, it goes to `next`
 * or to the title of the screen, its only `h1`, and never to the body, from where Tab starts the page again.
 */
function RetryButton({ inactive, next, onClick }: RetryButtonProps) {
  const button = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    const itself = button.current;
    // React runs this before it takes the button out of the page.
    return () => {
      if (document.activeElement === itself)
        (next?.current ?? document.querySelector('h1'))?.focus();
    };
  }, [next]);
  return (
    <Button
      ref={button}
      variant="secondary"
      labelId="comun.reintentar"
      inactive={inactive}
      onClick={onClick}
    />
  );
}
