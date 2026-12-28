import { useIntl } from 'react-intl';
import { Link as RouteLink } from 'wouter';

import { CodedError } from '../../../errors/coded-error';
import { CODES } from '../../../errors/codes';
import type { MessageId } from '../../../i18n/message-ids';
import { Icon, type IconName } from '../../atoms/icon/icon';
import styles from './tab-bar.module.css';

/** The four tabs of G2's board, in their order, each with its Lucide icon and its text. */
const TABS = {
  explore: { icon: 'compass', labelId: 'nav.explorar' },
  search: { icon: 'search', labelId: 'nav.buscar' },
  recipes: { icon: 'book', labelId: 'nav.recetario' },
  profile: { icon: 'user', labelId: 'nav.perfil' },
} as const satisfies Record<string, { icon: IconName; labelId: MessageId }>;

export type Tab = keyof typeof TABS;

interface TabBarProps {
  /**
   * The tab of the page that is open, which says so with `aria-current="page"`. None, while the page
   * does not know which one it is.
   */
  current: Tab | undefined;
  /** Where each tab goes, a path of the app that the page knows. */
  hrefs: Readonly<Record<Tab, string>>;
  /** A tab is about to open here, and not in another tab of the browser. */
  onOpen?: (tab: Tab) => void;
}

/**
 * Where a tab goes, read as loosely as an untyped caller, such as a control of Storybook or data,
 * can send the destinations. A tab with no destination, or an empty one, would be a link that leads
 * nowhere, so it throws `TAB_BAR_HREF_MISSING` instead.
 */
function hrefOf(
  hrefs: Readonly<Partial<Record<string, unknown>>> | undefined,
  tab: string,
): string {
  const href = hrefs?.[tab];
  if (typeof href !== 'string' || href === '') throw new CodedError(CODES.TAB_BAR_HREF_MISSING);
  return href;
}

/**
 * The tab bar of G2 (its board in 18a, 19a, 20a, 20b, 21a, 21c and 24a, and the PO's decisions of
 * 18/11/2026): the navigation landmark «Principal», with one link per tab, not a tab list, since
 * each tab goes to a page. The page says which tab is open, and the router
 * takes the person there without loading the app again.
 * The open one has the brand color, the indicator bar and the 800 weight besides
 * `aria-current="page"`, so it never depends on color (D-TABSTATE). In the compact mode, the labels
 * leave the sight and stay the names of the tabs (D-TABCOMPACT). A tab that it does not know, or a
 * tab with no destination, which can only arrive untyped, throws `TAB_BAR_TAB_UNKNOWN` or
 * `TAB_BAR_HREF_MISSING`.
 */
export function TabBar({ current, hrefs, onOpen }: TabBarProps) {
  const intl = useIntl();
  if (current !== undefined && !Object.hasOwn(TABS, current)) {
    throw new CodedError(CODES.TAB_BAR_TAB_UNKNOWN);
  }
  return (
    <nav aria-label={intl.formatMessage({ id: 'nav.principal' })} className={styles.bar}>
      <ul className={styles.tabs}>
        {Object.entries(TABS).map(([tab, { icon, labelId }]) => (
          <li key={tab}>
            <RouteLink
              href={hrefOf(hrefs, tab)}
              onClick={() => onOpen?.(tab as Tab)}
              aria-current={tab === current ? 'page' : undefined}
              className={styles.tab}
            >
              <span className={styles.icon}>
                <Icon name={icon} />
              </span>
              <span className={styles.label}>{intl.formatMessage({ id: labelId })}</span>
            </RouteLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
