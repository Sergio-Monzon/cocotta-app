import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Cocotte } from '../../../../../src/shared/ui/atoms/cocotte/cocotte';

/** The copies of the poses of the brand, byte for byte. */
const POSES = join(import.meta.dirname, '../../../../../src/shared/ui/atoms/cocotte/poses');

/** An element as a plain tree, without the names that only the code or only the file gives to its parts. */
function shape(element: Element): unknown {
  return {
    tag: element.tagName,
    attributes: Object.fromEntries(
      [...element.attributes]
        .filter(({ name }) => !['id', 'class'].includes(name))
        .map(({ name, value }) => [name, value]),
    ),
    children: [...element.children].map(shape),
  };
}

function source(pose: string) {
  const file = readFileSync(join(POSES, `${pose}.svg`), 'utf8');
  return new DOMParser().parseFromString(file, 'image/svg+xml').documentElement;
}

describe('Cocotte', () => {
  it.each([
    { celebrates: undefined, file: 'pose-neutral' },
    { celebrates: 'full', file: 'pose-celebrar' },
    { celebrates: 'brief', file: 'pose-celebrar' },
  ] as const)('is drawn exactly as the brand drew $file ($celebrates)', ({ celebrates, file }) => {
    const drawn = render(<Cocotte celebrates={celebrates} />).container.querySelector('svg');
    const pose = source(file);
    // Its handles at rest, which only its movement shows.
    for (const extra of drawn?.querySelectorAll('[data-only-moving]') ?? []) extra.remove();

    expect(drawn?.getAttribute('viewBox')).toBe(pose.getAttribute('viewBox'));
    expect([...(drawn?.children ?? [])].map(shape)).toEqual([...pose.children].map(shape));
  });

  it('says nothing to a screen reader, and repeats no id on a page with two', () => {
    const { container } = render(
      <>
        <Cocotte />
        <Cocotte />
      </>,
    );

    expect(container.querySelectorAll('svg')).toHaveLength(2);
    expect(screen.queryByRole('img')).toBeNull();
    for (const svg of container.querySelectorAll('svg')) {
      expect(svg.getAttribute('aria-hidden')).toBe('true');
    }
    expect(container.querySelector('[id]')).toBeNull();
  });
});
