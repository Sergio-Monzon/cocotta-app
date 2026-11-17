import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { Button } from '../../../../../src/shared/ui/atoms/button/button';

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
});
