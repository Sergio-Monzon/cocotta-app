import { FormattedMessage } from 'react-intl';
import { Link as RouteLink } from 'wouter';

import type { MessageId } from '../../../i18n/message-ids';
import styles from './view-tabs.module.css';

interface View {
  readonly href: string;
  readonly labelId: MessageId;
  readonly values: Readonly<Record<string, number>>;
}

interface ViewTabsProps {
  /** What the views are of, which names the landmark. */
  name: string;
  /** The two views of the page. */
  views: readonly [View, View];
  /** The address of the one that is open. */
  current: string;
  /** What the entry of the history goes on carrying, such as which screen opened the page. */
  state?: object | undefined;
}

/**
 * The two views of a page, as tabs (D-PROFILETABS): links and not a tab list, since each view has its
 * address. They change the view in the same entry of the history, so that «Atrás» leaves the page. The page
 * takes the focus to the view.
 */
export function ViewTabs({ name, views, current, state }: ViewTabsProps) {
  return (
    <nav aria-label={name} className={styles.tabs}>
      {views.map(({ href, labelId, values }) => (
        <RouteLink
          key={href}
          href={href}
          replace
          state={state}
          aria-current={href === current ? 'page' : undefined}
          className={styles.tab}
        >
          <FormattedMessage id={labelId} values={values} />
        </RouteLink>
      ))}
    </nav>
  );
}
