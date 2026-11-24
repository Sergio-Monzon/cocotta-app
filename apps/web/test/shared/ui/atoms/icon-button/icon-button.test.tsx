import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { IconButton } from '../../../../../src/shared/ui/atoms/icon-button/icon-button';
import { moduleCss, rulesOf } from '../../page-styles';

/** The rules of the module, as jsdom parses them, each with its media query. */
const rules = () => rulesOf(moduleCss('atoms/icon-button/icon-button.module.css'));

function declared(selector: string, media?: string) {
  return rules().find((rule) => rule.selector === selector && rule.media === media)?.style;
}

// The header icon buttons of G2 § 0.2: «Volver», «Cerrar», the close button of the sheet and
// «Accesibilidad» (D-HEADERICON, D-HEADERICONSTATE and D-ACCENTRY).
describe('IconButton', () => {
  it('is a button named from the catalog, with its Lucide icon', () => {
    render(
      <AppIntlProvider>
        <IconButton name="x" labelId="comun.cerrar" onClick={vi.fn()} />
      </AppIntlProvider>,
    );

    const button = screen.getByRole('button', { name: 'Cerrar' });
    expect(button.getAttribute('type')).toBe('button');
    expect(button.querySelector('svg')?.classList.contains('lucide-x')).toBe(true);
  });

  it('tells the page when it is pressed', () => {
    const onClick = vi.fn();
    render(
      <AppIntlProvider>
        <IconButton name="x" labelId="comun.cerrar" onClick={onClick} />
      </AppIntlProvider>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('hands its element to a ref, so the page can give it the focus back', () => {
    const ref = createRef<HTMLButtonElement>();
    render(
      <AppIntlProvider>
        <IconButton ref={ref} name="x" labelId="comun.cerrar" onClick={vi.fn()} />
      </AppIntlProvider>,
    );

    expect(ref.current).toBe(screen.getByRole('button', { name: 'Cerrar' }));
  });

  // D-HEADERICON: 44 × 44 at least, round, in `text.primary`, with its icon at `icon.size.md`, which
  // `Icon` draws at 1 em, as the board's `.ib`.
  it('draws a round button at the touch size, with its icon at icon.size.md', () => {
    const button = declared('.button');

    expect(button?.getPropertyValue('box-sizing')).toBe('border-box');
    expect(button?.getPropertyValue('min-width')).toBe('var(--cc-size-touch-min)');
    expect(button?.getPropertyValue('min-height')).toBe('var(--cc-size-touch-min)');
    expect(button?.getPropertyValue('font-size')).toBe('var(--cc-icon-size-md)');
    expect(button?.getPropertyValue('color')).toBe('var(--cc-color-text-primary)');
    expect(button?.getPropertyValue('border-radius')).toBe('var(--cc-radius-chip)');
    expect(button?.getPropertyValue('background-color')).toBe('transparent');
  });

  // D-HEADERICONSTATE: as the neutral button, no color on hover or when pressed; pressed, it sinks.
  it('keeps its color on hover and when pressed, and only sinks', () => {
    const all = rules();

    expect(all.filter(({ selector }) => selector.includes(':hover'))).toEqual([]);
    const pressed = all.filter(({ selector }) => selector.includes(':active'));
    expect(pressed.map(({ selector }) => selector)).toEqual(['.button:active']);
    expect(pressed[0]?.style.getPropertyValue('transform')).toBe(
      'translateY(var(--cc-button-pressed-offset))',
    );
    expect(pressed[0]?.style.getPropertyValue('color')).toBe('');
    expect(pressed[0]?.style.getPropertyValue('background')).toBe('');
  });

  it('shows the focus ring of G1, wider in the 7:1 themes', () => {
    expect(declared('.button:focus-visible')?.getPropertyValue('outline')).toBe(
      'var(--cc-focus-width) solid var(--cc-color-focus-ring)',
    );
    expect(
      declared('[data-contrast="more"] .button:focus-visible')?.getPropertyValue('outline-width'),
    ).toBe('var(--cc-focus-width-contrast-more)');
  });
});
