import { describe, expect, it } from 'vitest';

import { goesBelow } from '../../../src/features/recipes/caption-place';

// G1 § 7.2, R-4: over the photo only with the lines that the theme allows, and only if the first one
// starts at 78.5 % of its height or lower, where the scrim is dark enough to read it.
describe('where the author of a photo goes', () => {
  const theme = { maxLines: 2, topMin: 0.785 };

  it.each([
    ['one line at the bottom', { lines: 1, top: 0.875 }, false],
    ['two lines, the most that fit', { lines: 2, top: 0.79 }, false],
    ['two lines that start at the limit', { lines: 2, top: 0.785 }, false],
    ['two lines that start too high', { lines: 2, top: 0.757 }, true],
    ['three lines', { lines: 3, top: 0.8 }, true],
  ])('%s', (_name, caption, below) => {
    expect(goesBelow(caption, theme)).toBe(below);
  });

  it('allows one line in the themes at 7:1', () => {
    const contrast = { ...theme, maxLines: 1 };
    expect(goesBelow({ lines: 1, top: 0.875 }, contrast)).toBe(false);
    expect(goesBelow({ lines: 2, top: 0.8 }, contrast)).toBe(true);
  });
});
