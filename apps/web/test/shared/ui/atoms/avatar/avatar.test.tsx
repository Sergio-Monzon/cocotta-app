import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { Avatar } from '../../../../../src/shared/ui/atoms/avatar/avatar';

// D-AVATAR: the initial of the alias, which always goes beside the alias itself.
describe('Avatar', () => {
  it.each([
    ['marta_cocina', 'M'],
    ['ñoquis', 'Ñ'],
    ['7mares', '7'],
  ])('draws the initial of %s, only for the eye', (alias, initial) => {
    const { container } = render(<Avatar alias={alias} />);

    expect(container.textContent).toBe(initial);
    expect(container.firstElementChild?.getAttribute('aria-hidden')).toBe('true');
  });
});
