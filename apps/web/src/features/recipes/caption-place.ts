import { useLayoutEffect, useState, type RefObject } from 'react';

import { numberToken } from '../../shared/ui/tokens/read-token';

/** The author over a photo, as it is composed: its lines, and where the first starts, from 0 to 1. */
interface Caption {
  readonly lines: number;
  readonly top: number;
}

/** What the theme allows over a photo, from its tokens. */
interface Limits {
  readonly maxLines: number;
  readonly topMin: number;
}

/**
 * Whether the author goes whole under the photo (G1 § 7.2, R-4): over it, the text only has its contrast
 * where the scrim is dense, so it needs few lines and to start low enough.
 */
export function goesBelow({ lines, top }: Caption, { maxLines, topMin }: Limits): boolean {
  return lines > maxLines || top < topMin;
}

/**
 * Where the author of a photo goes, decided before it is painted (G1 § 7.5) and again when its width,
 * its text or the theme change. It measures a copy that nobody sees and that is always over the photo,
 * never the text itself: that one may have moved, and could never come back.
 */
export function useCaptionBelow(
  photo: RefObject<HTMLElement | null>,
  copy: RefObject<HTMLElement | null>,
): boolean {
  const [below, setBelow] = useState(false);
  useLayoutEffect(() => {
    const frame = photo.current;
    const text = copy.current;
    if (frame === null || text === null) return;
    const decide = () => {
      const area = frame.getBoundingClientRect();
      // Not on the page yet, as in a tab that is not open.
      if (area.height === 0) return;
      const box = text.getBoundingClientRect();
      setBelow(
        goesBelow(
          {
            lines: Math.round(box.height / Number.parseFloat(getComputedStyle(text).lineHeight)),
            top: (box.top - area.top) / area.height,
          },
          {
            maxLines: numberToken(text, '--cc-photo-caption-max-lines'),
            topMin: numberToken(text, '--cc-photo-caption-guard-top-min'),
          },
        ),
      );
    };
    decide();
    const size = new ResizeObserver(decide);
    size.observe(frame);
    size.observe(text);
    // The theme can change what it allows without changing any size.
    const theme = new MutationObserver(decide);
    theme.observe(document.documentElement, { attributeFilter: ['data-theme', 'data-contrast'] });
    return () => {
      size.disconnect();
      theme.disconnect();
    };
  }, [photo, copy]);
  return below;
}
