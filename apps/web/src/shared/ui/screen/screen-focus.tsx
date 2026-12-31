import {
  createContext,
  useContext,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
  type RefObject,
} from 'react';
import { useIntl } from 'react-intl';
import { useLocation } from 'wouter';

import { CodedError } from '../../errors/coded-error';
import { CODES } from '../../errors/codes';
import styles from './screen-focus.module.css';

/** What the title of a screen needs to know to tell the first load from a change of screen. */
interface ScreenChanges {
  /** How many times the path has changed since the app started. */
  count: number;
  /** The count at which the first screen showed its title, empty until then. */
  firstScreen: RefObject<number | undefined>;
}

const ScreenChangesContext = createContext<ScreenChanges | null>(null);

interface ScreenFocusProps {
  /**
   * The same path for every address of one screen, such as the two tabs of a profile: going from one to
   * another is no change of screen. Without it, each address is a screen.
   */
  screenOf?: ((path: string) => string) | undefined;
  children: ReactNode;
}

/**
 * Counts the changes of screen, so that each `ScreenTitle` knows whether it arrived with the first
 * load or after a navigation (ADR-0012). It goes inside the router and around every screen. It lives
 * in `shared/ui`, not in `app/`, so that the template of a form page and the screens of `features/`
 * can use the title without importing from the app.
 */
export function ScreenFocus({ screenOf = (path) => path, children }: ScreenFocusProps) {
  const [address] = useLocation();
  const path = screenOf(address);
  const [seen, setSeen] = useState({ path, count: 0 });
  // A new path is a change of screen. React allows this update while it renders: it renders again
  // at once, before anything reaches the page.
  const count = seen.path === path ? seen.count : seen.count + 1;
  if (seen.path !== path) setSeen({ path, count });
  const firstScreen = useRef<number>(undefined);
  const changes = useMemo(() => ({ count, firstScreen }), [count]);
  return <ScreenChangesContext value={changes}>{children}</ScreenChangesContext>;
}

function useScreenChanges(): ScreenChanges {
  const changes = useContext(ScreenChangesContext);
  if (changes === null) throw new CodedError(CODES.SCREEN_FOCUS_MISSING);
  return changes;
}

/** Whether the title belongs to a screen that took the place of the content, as c15. */
const InPlaceContext = createContext(false);

/**
 * Around a screen that takes the place of the content without a change of address, as c15, «Tu
 * sesión ha caducado» (G2 § 15): its title takes the page to the top and the focus to itself as
 * soon as it appears, also on the first load, because nothing that the person did brought it there
 * and a screen reader has to start reading it.
 */
export function ScreenInPlace({ children }: { children: ReactNode }) {
  return <InPlaceContext value={true}>{children}</InPlaceContext>;
}

interface ScreenTitleProps {
  /** The home page, whose tab keeps the name of the app alone, «Cocotta» (D-T10TEXTS), without `tabName`. */
  home?: boolean;
  /** What the tab of the browser says instead of the title, on a part of the screen with its own address. */
  tabName?: string | undefined;
  /**
   * How it is written: as the title of a screen, as the small one in the header of a step of a recipe, or
   * as the large one of a screen with little else (G2 § 9).
   */
  look?: 'screen' | 'label' | 'display';
  /** The id of the text that a screen reader says after it, when it takes the focus. */
  describedBy?: string | undefined;
  children: ReactNode;
}

/**
 * The title of a screen, its one `h1` (D-HEADERLINK). When it arrives after a change of screen, it
 * takes the page to the top and the focus to itself, so that a screen reader starts reading there
 * (G2 § 15, ADR-0012). The first title that the app shows only notes the count at which it came: an
 * address that ends somewhere else, such as one that the app does not know, is still the first load,
 * and the first load leaves the focus and the scroll alone.
 *
 * It also names the tab of the browser after the screen, with its own text, as
 * «{pantalla} · Cocotta» (`app.titulo_pestana`, WCAG 2.4.2), so that every screen gets it.
 */
export function ScreenTitle({
  home = false,
  tabName,
  look = 'screen',
  describedBy,
  children,
}: ScreenTitleProps) {
  const { count, firstScreen } = useScreenChanges();
  const inPlace = useContext(InPlaceContext);
  const intl = useIntl();
  const title = useRef<HTMLHeadingElement>(null);

  // Before the page is painted, so that the new screen never shows at the old scroll position.
  useLayoutEffect(() => {
    firstScreen.current ??= count;
    // Also true when React runs this effect a second time on the first screen, as `StrictMode` does.
    if (count === firstScreen.current && !inPlace) return;
    window.scrollTo(0, 0);
    title.current?.focus({ preventScroll: true });
  }, [count, firstScreen, inPlace]);

  // After every render, so that the tab follows the text of the title, which may come from the
  // catalog through a component. The text is read from the page: the title holds any node. A title
  // with no text yet leaves the tab with the name that it had, never « · Cocotta».
  useLayoutEffect(() => {
    if (home && tabName === undefined) {
      document.title = intl.formatMessage({ id: 'app.name' });
      return;
    }
    const text = tabName ?? title.current?.textContent.trim();
    if (!text) return;
    document.title = intl.formatMessage({ id: 'app.titulo_pestana' }, { pantalla: text });
  });

  // `tabIndex={-1}`: the code can give it the focus, and the tab key skips it, since it is no control.
  return (
    <h1
      ref={title}
      tabIndex={-1}
      className={[styles.title, look !== 'screen' && styles[look]].filter(Boolean).join(' ')}
      aria-describedby={describedBy}
    >
      {children}
    </h1>
  );
}
