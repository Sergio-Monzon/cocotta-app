import { useEffect, useRef, useState } from 'react';

/** Whether there is more of the screen under its foot: `end` goes after everything. */
export function useMoreBelow() {
  const end = useRef<HTMLDivElement>(null);
  const [more, setMore] = useState(false);
  useEffect(() => {
    if (end.current === null) return;
    const observer = new IntersectionObserver(
      (entries) => {
        setMore(entries.at(-1)?.isIntersecting === false);
      },
      // A window with a zoom can be left a fraction of a pixel above the end.
      { rootMargin: '0px 0px 2px' },
    );
    observer.observe(end.current);
    return () => {
      observer.disconnect();
    };
  }, []);
  return { end, more };
}
