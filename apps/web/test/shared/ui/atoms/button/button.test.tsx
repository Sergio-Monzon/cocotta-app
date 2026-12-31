import { fireEvent, render, screen } from '@testing-library/react';
import { createRef, type ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { Button } from '../../../../../src/shared/ui/atoms/button/button';
import { moduleCss, rulesOf } from '../../page-styles';

/** The declarations of a rule of `button.module.css`, inside the media query `media` if given. */
function declared(selector: string, media?: string) {
  return rulesOf(moduleCss('atoms/button/button.module.css')).find(
    (rule) => rule.selector === selector && rule.media === media,
  )?.style;
}

function renderButton(button: ReactElement) {
  render(<AppIntlProvider>{button}</AppIntlProvider>);
  return screen.getByRole('button');
}

describe('Button', () => {
  it('says what it does with a text from the catalog', () => {
    renderButton(<Button variant="serious" labelId="moderacion.bloquear.confirmar" />);

    expect(screen.getByRole('button', { name: 'Bloquear' })).toBeDefined();
  });

  it('formats its text with the values that it receives', () => {
    renderButton(<Button size="cook" labelId="cocinar.siguiente" values={{ ultimo: 'si' }} />);

    expect(screen.getByRole('button', { name: 'Terminar' })).toBeDefined();
  });

  it('is a plain button, so that it never sends a form by accident', () => {
    expect(renderButton(<Button labelId="comun.cancelar" />).getAttribute('type')).toBe('button');
  });

  it('sends a form when it is asked to', () => {
    expect(
      renderButton(<Button type="submit" labelId="onboarding.continuar" />).getAttribute('type'),
    ).toBe('submit');
  });

  // A dialog gives the focus first to its option that changes nothing (G2 § 0.5).
  it('hands its element to a ref, so that a dialog can give it the focus', () => {
    const ref = createRef<HTMLButtonElement>();

    const button = renderButton(<Button ref={ref} labelId="comun.cancelar" />);

    expect(ref.current).toBe(button);
  });

  it('does what it is for when pressed', () => {
    const onClick = vi.fn();

    fireEvent.click(renderButton(<Button labelId="comun.cancelar" onClick={onClick} />));

    expect(onClick).toHaveBeenCalledOnce();
  });

  it('keeps its icon out of its name, because the text already says it', () => {
    const button = renderButton(
      <Button
        size="cook"
        labelId="cocinar.siguiente"
        values={{ ultimo: 'no' }}
        icon="siguiente"
        iconPosition="end"
      />,
    );

    expect(button.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(screen.getByRole('button', { name: 'Siguiente' })).toBe(button);
  });

  it('places its icon before the text, or after it when asked', () => {
    const before = renderButton(<Button labelId="cocinar.atras" icon="atras" />);
    expect(before.firstElementChild?.tagName).toBe('svg');

    render(
      <AppIntlProvider>
        <Button
          labelId="cocinar.siguiente"
          values={{ ultimo: 'no' }}
          icon="siguiente"
          iconPosition="end"
        />
      </AppIntlProvider>,
    );
    const after = screen.getByRole('button', { name: 'Siguiente' });
    expect(after.lastElementChild?.tagName).toBe('svg');
  });

  // G2 § 0.2: an inactive button still takes the focus, so a person can reach it and learn why.
  describe('while inactive', () => {
    it('stays focusable, and says that it is inactive', () => {
      const button = renderButton(<Button labelId="onboarding.continuar" inactive />);

      button.focus();

      expect(document.activeElement).toBe(button);
      expect(button.hasAttribute('disabled')).toBe(false);
      expect(button.getAttribute('aria-disabled')).toBe('true');
    });

    it('does not do what it is for when pressed, and lets the page say why', () => {
      const onClick = vi.fn();
      const onInactiveClick = vi.fn();

      fireEvent.click(
        renderButton(
          <Button
            labelId="onboarding.continuar"
            inactive
            onClick={onClick}
            onInactiveClick={onInactiveClick}
          />,
        ),
      );

      expect(onClick).not.toHaveBeenCalled();
      expect(onInactiveClick).toHaveBeenCalledOnce();
    });
  });

  // G2 § 12, as «Atrás» of «Cocinar ahora».
  it('shows only its icon in the compact mode when asked, and keeps its name', () => {
    const button = renderButton(<Button labelId="cocinar.atras" icon="atras" compactIcon />);

    expect(screen.getByRole('button', { name: 'Atrás' })).toBe(button);
    expect(button.querySelector(':scope > span')?.textContent).toBe('Atrás');
    const hidden = declared('[data-text-scale="compact"] .compactIcon > span');
    expect(hidden?.getPropertyValue('position')).toBe('absolute');
    // Never `display: none`, which would take the name away.
    expect(hidden?.getPropertyValue('display')).toBe('');
  });

  it('is not marked inactive when it is active', () => {
    expect(renderButton(<Button labelId="comun.cancelar" />).hasAttribute('aria-disabled')).toBe(
      false,
    );
  });

  it('points to the text that describes it, such as the error below an inactive button', () => {
    const button = renderButton(
      <Button labelId="onboarding.continuar" inactive aria-describedby="continue-error" />,
    );

    expect(button.getAttribute('aria-describedby')).toBe('continue-error');
  });

  // D-HOVER (PO, 15/11/2026). jsdom has no `:hover` or `:active`, so these read the rules of the
  // module. `tools/check-contrast.mjs` checks the contrast of these colors in the four themes.
  describe('on hover and when pressed', () => {
    it('gives the outline and the text of the secondary the hover color of the brand', () => {
      const hover = declared('.secondary:hover:not([aria-disabled="true"])', '(hover: hover)');

      expect(hover?.getPropertyValue('border-color')).toBe('var(--cc-color-brand-primary-hover)');
      expect(hover?.getPropertyValue('color')).toBe('var(--cc-color-brand-primary-hover)');
    });

    it('gives them the pressed color of the brand when pressed', () => {
      const pressed = declared('.secondary:active:not([aria-disabled="true"])');

      expect(pressed?.getPropertyValue('border-color')).toBe(
        'var(--cc-color-brand-primary-pressed)',
      );
      expect(pressed?.getPropertyValue('color')).toBe('var(--cc-color-brand-primary-pressed)');
    });

    it('changes color on hover only with a pointer that can hover, so a tap leaves no trace', () => {
      const hovering = rulesOf(moduleCss('atoms/button/button.module.css')).filter((rule) =>
        rule.selector.includes(':hover'),
      );

      expect(hovering.map((rule) => rule.selector)).toEqual([
        '.primary:hover:not([aria-disabled="true"])',
        '.secondary:hover:not([aria-disabled="true"])',
      ]);
      expect(hovering.filter((rule) => rule.media !== '(hover: hover)')).toEqual([]);
    });

    it('keeps the colors of the neutral and the serious button, which only sink 1 px', () => {
      const changing = rulesOf(moduleCss('atoms/button/button.module.css')).filter(
        (rule) =>
          /\.(neutral|serious)\b/.test(rule.selector) && /:(hover|active)/.test(rule.selector),
      );

      expect(changing).toEqual([]);
      expect(
        declared('.button:active:not([aria-disabled="true"])')?.getPropertyValue('transform'),
      ).toBe('translateY(var(--cc-button-pressed-offset))');
    });
  });
});
