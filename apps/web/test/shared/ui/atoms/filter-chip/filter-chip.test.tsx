import { fireEvent, render, screen } from '@testing-library/react';
import { createRef, type ComponentProps } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { FilterChip } from '../../../../../src/shared/ui/atoms/filter-chip/filter-chip';
import { moduleCss, rulesOf } from '../../page-styles';

type Props = ComponentProps<typeof FilterChip>;

const chip = (props: Partial<Props> = {}) =>
  render(
    <AppIntlProvider>
      <FilterChip labelId="receta.dificultad.facil" onRemove={vi.fn()} {...props} />
    </AppIntlProvider>,
  );

// b4 of M4: a filter that is on, which goes away when it is pressed.
describe('FilterChip', () => {
  it('shows the filter, and its name says what pressing it does', () => {
    chip();
    const button = screen.getByRole('button', { name: 'Quitar el filtro: Fácil' });

    expect(button.textContent).toBe('Fácil');
    expect(button.getAttribute('type')).toBe('button');
    expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
  });

  it('takes the values of its message', () => {
    chip({ labelId: 'buscar.filtro.tiempo', values: { n: 30 } });

    expect(screen.getByRole('button', { name: 'Quitar el filtro: Hasta 30 min' })).toBeDefined();
  });

  it('asks the page to take it out, and gives it the button for the focus', () => {
    const onRemove = vi.fn();
    const ref = createRef<HTMLButtonElement>();
    chip({ onRemove, ref });
    const button = screen.getByRole('button');

    fireEvent.click(button);

    expect(onRemove).toHaveBeenCalledOnce();
    expect(ref.current).toBe(button);
  });

  it('is as high as a touch area, with the focus ring of every control', () => {
    const rules = rulesOf(moduleCss('atoms/filter-chip/filter-chip.module.css'));
    const declared = (selector: string) => rules.find((rule) => rule.selector === selector)?.style;

    expect(declared('.chip')?.minHeight).toBe('var(--cc-size-touch-min)');
    expect(declared('.chip:focus-visible')?.outline).toContain('var(--cc-color-focus-ring)');
  });
});
