import { AVATAR_DRAWINGS } from '@cocotta/contracts';
import { fireEvent, render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Avatar } from '../../../../../src/shared/ui/atoms/avatar/avatar';

// D-AVATAR: the initial of the alias, one of our drawings or a photo. Its alias always goes beside it.
describe('Avatar', () => {
  it.each([
    ['marta_cocina', 'M'],
    ['ñoquis', 'Ñ'],
    ['7mares', '7'],
  ])('draws the initial of %s, only for the eye', (alias, initial) => {
    const { container } = render(<Avatar alias={alias} avatar={{ kind: 'initial' }} />);

    expect(container.textContent).toBe(initial);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });

  it('has a drawing of its own for each one of the API, in place of the initial', () => {
    const files = AVATAR_DRAWINGS.map((drawing) => {
      const { container } = render(<Avatar alias="marta" avatar={{ kind: 'drawing', drawing }} />);
      expect(container.textContent).toBe('');
      expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
      return container.querySelector('img')?.getAttribute('src');
    });

    expect(new Set(files).size).toBe(8);
    expect(files).not.toContain(null);
  });

  // The link of a photo works for an hour at most, so a page left open can find it expired.
  it('goes back to the initial when its photo does not load, and tries a new link', () => {
    const photo = (name: string) =>
      ({ kind: 'photo', photo: `https://p.example/${name}` }) as const;
    const { container, rerender } = render(<Avatar alias="marta" avatar={photo('old')} />);
    const image = () => container.querySelector('img');
    expect(image()?.getAttribute('src')).toBe('https://p.example/old');

    fireEvent.error(image() as HTMLImageElement);
    expect(image()).toBeNull();
    expect(container.textContent).toBe('M');

    rerender(<Avatar alias="marta" avatar={photo('new')} />);
    expect(image()?.getAttribute('src')).toBe('https://p.example/new');
  });
});
