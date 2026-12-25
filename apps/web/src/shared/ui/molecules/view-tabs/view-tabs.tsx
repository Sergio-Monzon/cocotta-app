import { FormattedMessage } from 'react-intl';
import { Link as RouteLink } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';

import type { MessageId } from '../../../i18n/message-ids';
import styles from './view-tabs.module.css';

interface View {
  readonly href: string;
  readonly labelId: MessageId;
  readonly values?: Readonly<Record<string, number>>;
}

/** In the entry of the second view: the first one is right behind it. */
const BEHIND = 'firstViewBehind';

interface ViewTabsProps {
  /** What the views are of, which names the landmark. */
  name: string;
  /** The two views of the page. */
  views: readonly [View, View];
  /** The address of the one that is open. */
  current: string;
  /** What the entry of the history goes on carrying, such as which screen opened the page. */
  state?: object | undefined;
  /** «Atrás» of the second view goes to the first one, once, and not out of the page. */
  backToFirst?: boolean;
}

/**
 * The two views of a page, as tabs (D-PROFILETABS): links and not a tab list, since each view has its
 * address. They change the view in the same entry of the history, so that «Atrás» leaves the page, unless
 * `backToFirst` gives the second one an entry of its own. The page takes the focus to the view.
 */
export function ViewTabs({ name, views, current, state, backToFirst = false }: ViewTabsProps) {
  const entry = useHistoryState<unknown>();
  const behind = typeof entry === 'object' && entry !== null && BEHIND in entry;
  const [first, second] = views;
  const onFirst = current === first.href;
  return (
    <nav aria-label={name} className={styles.tabs}>
      {views.map(({ href, labelId, values }) => (
        <RouteLink
          key={href}
          href={href}
          replace={!(backToFirst && onFirst && href === second.href)}
          state={
            backToFirst && href === second.href && (onFirst || behind)
              ? { ...state, [BEHIND]: true }
              : state
          }
          onClick={(event) => {
            // Going back instead of forward, the history never fills with one view after the other.
            if (!behind || onFirst || href !== first.href) return;
            event.preventDefault();
            window.history.back();
          }}
          aria-current={href === current ? 'page' : undefined}
          className={styles.tab}
        >
          <FormattedMessage id={labelId} values={values} />
        </RouteLink>
      ))}
    </nav>
  );
}
