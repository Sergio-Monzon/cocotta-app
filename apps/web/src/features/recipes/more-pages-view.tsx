import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { FormattedMessage } from 'react-intl';

import type { MessageId } from '../../shared/i18n/message-ids';
import { Button } from '../../shared/ui/atoms/button/button';
import { Status } from '../../shared/ui/molecules/status/status';
import { RetryButton } from '../../shared/ui/screen/retry-button';
import styles from './more-pages-view.module.css';
import type { MorePages } from './use-pages';

/**
 * Gives the focus to the first new recipe of `list` when more of them arrive: it was on a button that
 * may be gone. It stays on a recipe of the list that the person is using meanwhile. A recipe that has no
 * link has another control.
 */
export function useNewRecipeFocus(list: RefObject<HTMLElement | null>, count: number): void {
  const shown = useRef(0);
  useLayoutEffect(() => {
    const before = shown.current;
    shown.current = count;
    if (before === 0 || count <= before) return;
    if (list.current?.contains(document.activeElement)) return;
    list.current?.children[before]?.querySelector<HTMLElement>('a, button')?.focus();
  }, [list, count]);
}

/** What it says of its list. */
export interface MorePagesTexts {
  readonly loadingId: MessageId;
  readonly errorId: MessageId;
  /** What «Ver más» brings, for whoever hears it apart from the list. */
  readonly moreNameId?: MessageId;
}

const RECIPES: MorePagesTexts = { loadingId: 'explorar.cargando', errorId: 'explorar.error' };

interface MorePagesViewProps {
  more: MorePages;
  /** Those of recipes, unless the list has something else. */
  texts?: MorePagesTexts;
  /** Says nothing while the page arrives, because the screen says it itself. */
  waitingSaid?: boolean;
  /** What takes the focus of «Reintentar» once it works, instead of the title of the screen. */
  afterRetry?: RefObject<HTMLElement | null> | undefined;
}

/** What goes under a list that comes page by page: «Ver más», and what the next page is doing. */
export function MorePagesView({
  more: { status, onMore, onRetry },
  texts: { loadingId, errorId, moreNameId } = RECIPES,
  waitingSaid = false,
  afterRetry,
}: MorePagesViewProps) {
  const [retrying, setRetrying] = useState(false);
  const loading = status === 'loading';
  // The button stays, inactive, while it tries again: whoever pressed it with the keyboard is on it.
  const retry = status === 'failed' || (loading && retrying);
  const silent = status === 'ready' || (loading && waitingSaid);
  return (
    <>
      {/* Its live region is on the page before the message goes in, so that it is announced. */}
      <div className={silent ? undefined : styles.item}>
        <Status tone={status === 'failed' ? 'error' : 'info'}>
          {!silent && <FormattedMessage id={loading ? loadingId : errorId} />}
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
            nameId={moreNameId}
            inactive={loading}
            onClick={() => {
              setRetrying(false);
              onMore();
            }}
          />
        </div>
      )}
    </>
  );
}
