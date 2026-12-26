import { useLayoutEffect, useRef, type ReactNode } from 'react';

import styles from './view-panel.module.css';

interface ViewPanelProps {
  /** Which of the two views it shows. */
  second: boolean;
  /** The id of its title, for the list in it. */
  titleId: string;
  title: ReactNode;
  /** Whether the title is seen. With tabs, the open one already shows it. */
  titled?: boolean;
  children: ReactNode;
}

/**
 * What the tabs of a page open (D-PROFILETABS, D-EXPLORETABS), under them. It takes the focus when the
 * person changes the tab, and leaves the page where it is.
 */
export function ViewPanel({ second, titleId, title, titled = false, children }: ViewPanelProps) {
  const view = useRef<HTMLElement>(null);
  const shown = useRef(second);
  useLayoutEffect(() => {
    if (shown.current === second) return;
    shown.current = second;
    view.current?.focus({ preventScroll: true });
  }, [second]);
  return (
    <section ref={view} tabIndex={-1} aria-labelledby={titleId} className={styles.view}>
      <h2 id={titleId} className={titled ? styles.heading : styles.heard}>
        {title}
      </h2>
      {children}
    </section>
  );
}
