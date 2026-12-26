import { matchRoute, useLocation, useRouter, type RouteProps } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';

import {
  COLLECTION_PATH,
  COOKBOOK_PATH,
  NEW_COLLECTION_PATH,
} from '../features/collections/collection-routes';
import {
  EXPLORE_PATH,
  EXPLORE_QUICK_PATH,
  NEW_RECIPE_PATH,
  openedFromCard,
  openedFromCookbook,
  openedFromSearch,
  PROFILE_PATH,
  RECIPE_PATH,
  RECIPES_PATH,
  SEARCH_PATH,
} from '../features/recipes/recipe-routes';
import { SETTINGS_PATH } from '../features/sign-in/return-path';
import type { SessionState } from '../shared/session/session';
import { useSession } from '../shared/session/session-provider';
import { TabBar, type Tab } from '../shared/ui/molecules/tab-bar/tab-bar';
import styles from './app.module.css';

const HREFS = {
  explore: '/',
  search: SEARCH_PATH,
  recipes: COOKBOOK_PATH,
  profile: SETTINGS_PATH,
} as const satisfies Record<Tab, string>;

/** The tab of each address that has the bar. The first one that matches counts. */
const TABS: readonly (readonly [NonNullable<RouteProps['path']>, Tab | 'none' | 'by-origin'])[] = [
  [EXPLORE_PATH, 'explore'],
  [EXPLORE_QUICK_PATH, 'explore'],
  [PROFILE_PATH, 'explore'],
  [SEARCH_PATH, 'search'],
  [COOKBOOK_PATH, 'recipes'],
  [RECIPES_PATH, 'recipes'],
  // Creating a collection has no bar, as writing a recipe below.
  [NEW_COLLECTION_PATH, 'none'],
  [COLLECTION_PATH, 'by-origin'],
  // Writing a recipe has no bar. The next pattern would take it for the id of one.
  [NEW_RECIPE_PATH, 'none'],
  [RECIPE_PATH, 'by-origin'],
  [SETTINGS_PATH, 'profile'],
];

/**
 * The tab of a recipe, or of a collection, is where its «Volver» goes. Nobody knows it until the session
 * is known.
 */
function tabByOrigin(status: SessionState['status'], state: unknown): Tab | undefined {
  if (openedFromSearch(state)) return 'search';
  if (openedFromCookbook(state)) return 'recipes';
  if (openedFromCard(state) || status === 'signed-out') return 'explore';
  return status === 'signed-in' ? 'recipes' : undefined;
}

/**
 * The tab bar at the foot of the page, with a session or without it. It is only on the screens of its
 * four tabs: not on one that the person has to finish or leave, such as a form or signing in.
 */
export function AppTabs() {
  const { status } = useSession();
  const [path] = useLocation();
  const { parser } = useRouter();
  const state = useHistoryState<unknown>();
  const tab = TABS.find(([pattern]) => matchRoute(parser, pattern, path)[0])?.[1] ?? 'none';
  if (tab === 'none') return null;
  return (
    <div className={styles.tabs}>
      <TabBar
        current={tab === 'by-origin' ? tabByOrigin(status, state) : tab}
        hrefs={HREFS}
        onOpen={(opened) => {
          // From one of its own tabs there is no change of screen, whose title would do it.
          if (opened === 'explore' && EXPLORE_PATH.test(path)) window.scrollTo(0, 0);
        }}
      />
    </div>
  );
}
