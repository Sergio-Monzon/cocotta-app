import type { RefObject } from 'react';

import { MorePagesView, type MorePagesTexts } from './more-pages-view';
import styles from './more-pages-view.module.css';
import { RecipeCards } from './recipe-card';
import type { RecipePages } from './use-recipe-pages';

interface RecipePagesViewProps {
  pages: RecipePages;
  /** Whether each card says who published it. */
  byline: boolean;
  texts?: MorePagesTexts;
  /** The screen says itself that the first recipes are on their way, so this does not say it too. */
  waitingSaid?: boolean;
  /** What takes the focus of «Reintentar» once it works, instead of the title of the screen. */
  afterRetry?: RefObject<HTMLElement | null> | undefined;
}

/** A list of public recipes with what it takes to bring more of them, which go after the others. */
export function RecipePagesView({
  pages,
  byline,
  texts,
  waitingSaid = false,
  afterRetry,
}: RecipePagesViewProps) {
  const { recipes } = pages;
  return (
    <div className={styles.pages}>
      {recipes.length > 0 && <RecipeCards recipes={recipes} byline={byline} />}
      <MorePagesView
        more={pages}
        {...(texts && { texts })}
        waitingSaid={waitingSaid && recipes.length === 0}
        afterRetry={afterRetry}
      />
    </div>
  );
}
