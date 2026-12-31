import { useEffect, useRef } from 'react';

import styles from './cook.module.css';

/**
 * How much of a long step is left to read, with the phone lying down (L16 of M5): there the text is cut
 * between two lines and seems whole. The page is what moves, and phones hide its own bar. The styles show
 * it only there. It says nothing to a screen reader, which reads the whole step.
 */
export function CookReadingBar() {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function draw() {
      const { scrollHeight, clientHeight, scrollTop } = document.documentElement;
      const outOfSight = scrollHeight - clientHeight;
      if (bar.current === null) return;
      // As with the line over the foot, a zoom can leave a fraction of a pixel.
      bar.current.hidden = outOfSight <= 2;
      if (bar.current.hidden) return;
      bar.current.style.setProperty('--shown', String(clientHeight / scrollHeight));
      bar.current.style.setProperty('--read', String(Math.min(scrollTop / outOfSight, 1)));
    }
    // Another step, or another size of the text.
    const observer = new ResizeObserver(draw);
    observer.observe(document.body);
    window.addEventListener('scroll', draw, { passive: true });
    window.addEventListener('resize', draw);
    draw();
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', draw);
      window.removeEventListener('resize', draw);
    };
  }, []);
  return (
    <div className={styles.reading} aria-hidden="true">
      <div ref={bar} data-reading />
    </div>
  );
}
