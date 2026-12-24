import { useEffect, useState } from 'react';

import styles from './arrival-heard.module.css';

/**
 * Says the title of a screen once what it was waiting for is there (`arrived`), for whoever does not see
 * it (WCAG 4.1.3). On the first load the focus stays where it was (ADR-0012), so after «cargando…» a
 * screen reader would hear nothing more. When the title has taken the focus, that already says it.
 *
 * It stays on the page from before the title, because a live region only announces what changes in it.
 */
export function ArrivalHeard({ arrived }: { arrived: boolean }) {
  const [heard, setHeard] = useState('');
  useEffect(() => {
    if (!arrived) return;
    // The only `h1` of the page, which took the focus, if it had to, before this effect.
    const title = document.querySelector('h1');
    if (title !== null && title !== document.activeElement) setHeard(title.textContent);
  }, [arrived]);
  return (
    <p role="status" className={styles.heard}>
      {heard}
    </p>
  );
}
