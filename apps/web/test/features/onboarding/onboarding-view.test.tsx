import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  OnboardingView,
  type OnboardingViewProps,
} from '../../../src/features/onboarding/onboarding-view';
import styles from '../../../src/features/onboarding/onboarding-view.module.css';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';
import { clearPageStyles, stylePage } from '../../shared/ui/page-styles';

/** The rules of the view, without the comments, whose token names would read as classes. */
const CSS = readFileSync(
  join(import.meta.dirname, '../../../src/features/onboarding/onboarding-view.module.css'),
  'utf8',
).replaceAll(/\/\*[\s\S]*?\*\//g, '');

const QUESTION = '¿Cómo sueles cocinar?';
const BY_TASTE = 'Cocino por gusto o de vez en cuando';
const DAILY = 'Cocino a diario o de forma profesional';
const UNANSWERED = 'Error: elige una opción para continuar.';
const OFFLINE =
  'Error: sin conexión. Lo que has escrito sigue aquí: vuelve a intentarlo cuando tengas conexión.';
const SERVER = 'Error: algo ha fallado por nuestra parte. Vuelve a intentarlo en un rato.';

function renderView(props: Partial<OnboardingViewProps> = {}) {
  const onChoose = vi.fn<OnboardingViewProps['onChoose']>();
  const onContinue = vi.fn<OnboardingViewProps['onContinue']>();
  render(
    <AppIntlProvider>
      <ScreenFocus>
        <OnboardingView saving={false} onChoose={onChoose} onContinue={onContinue} {...props} />
      </ScreenFocus>
    </AppIntlProvider>,
  );
  return { onChoose, onContinue };
}

function continueButton() {
  return screen.getByRole('button', { name: 'Continuar' });
}

function option(name: string) {
  return screen.getByRole('radio', { name });
}

/** The text of every live region of the page that holds a message. */
function messages(): string[] {
  return [...screen.getAllByRole('status'), ...screen.getAllByRole('alert')]
    .map((region) => region.textContent)
    .filter((text) => text !== '');
}

// G2 § 4, 17a, 17b and s2: one question, its two options and «Continuar» in a fixed footer.
describe('OnboardingView', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearPageStyles();
  });

  describe('unanswered (17a)', () => {
    it('asks its question as the one title of the screen, with the lead under it', () => {
      renderView();

      expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
        QUESTION,
      ]);
      expect(
        screen.getByText(
          'Así ponemos primero lo que más te sirve. Puedes cambiarlo cuando quieras en Ajustes.',
        ),
      ).toBeDefined();
    });

    it('offers the two options in their fixed order, named by the question, with none chosen', () => {
      renderView();

      const group = screen.getByRole('radiogroup', { name: QUESTION });
      expect(group.getAttribute('aria-required')).toBe('true');
      const radios = screen.getAllByRole('radio');
      expect(radios.map((radio) => radio.getAttribute('aria-checked'))).toEqual(['false', 'false']);
      expect(radios).toEqual([option(BY_TASTE), option(DAILY)]);
      expect(option(BY_TASTE).getAttribute('aria-describedby')).not.toBeNull();
    });

    it('makes «Continuar» inactive but focusable, and hands its press to the screen', () => {
      const { onContinue } = renderView();

      expect(continueButton().getAttribute('aria-disabled')).toBe('true');
      fireEvent.click(continueButton());

      expect(onContinue).toHaveBeenCalledOnce();
    });

    it('hands the option that the person chooses to the screen', () => {
      const { onChoose } = renderView();

      fireEvent.click(option(DAILY));

      expect(onChoose).toHaveBeenCalledExactlyOnceWith('diario');
    });

    // G2 § 0.5: the live regions are on the page before their first message.
    it('keeps the live regions of its footer on the page, empty, and describes nothing', () => {
      renderView();

      expect(screen.getAllByRole('alert').length).toBeGreaterThan(0);
      expect(messages()).toEqual([]);
      expect(continueButton().getAttribute('aria-describedby')).toBeNull();
    });
  });

  // G2 § 4, 17a after «Continuar»: the error in the footer, above the button, which it describes.
  describe('with the error of the unanswered question', () => {
    it('says it above «Continuar», as an alert that describes the button', () => {
      renderView({ messageId: 'onboarding.error' });

      expect(messages()).toEqual([UNANSWERED]);
      const error = screen.getByText('elige una opción para continuar.').closest('p');
      expect(continueButton().getAttribute('aria-describedby')).toBe(error?.id);
      expect(error?.compareDocumentPosition(continueButton())).toBe(
        Node.DOCUMENT_POSITION_FOLLOWING,
      );
    });
  });

  describe('with an option chosen (17b)', () => {
    it('marks it chosen, and makes «Continuar» active', () => {
      const { onContinue } = renderView({ answer: 'diario' });

      expect(option(DAILY).getAttribute('aria-checked')).toBe('true');
      expect(option(BY_TASTE).getAttribute('aria-checked')).toBe('false');
      expect(continueButton().getAttribute('aria-disabled')).toBeNull();
      fireEvent.click(continueButton());

      expect(onContinue).toHaveBeenCalledOnce();
    });
  });

  describe('while it saves', () => {
    it('makes «Continuar» and the options inactive, and hands no press on', () => {
      const { onChoose, onContinue } = renderView({ answer: 'diario', saving: true });

      expect(continueButton().getAttribute('aria-disabled')).toBe('true');
      expect(option(BY_TASTE).getAttribute('aria-disabled')).toBe('true');
      fireEvent.click(continueButton());
      fireEvent.click(option(BY_TASTE));

      expect(onContinue).not.toHaveBeenCalled();
      expect(onChoose).not.toHaveBeenCalled();
    });
  });

  describe('when the answer could not be saved', () => {
    it.each([
      ['comun.sin_conexion', OFFLINE],
      ['comun.error_servidor', SERVER],
    ] as const)('says %s above «Continuar», which it describes', (messageId, text) => {
      renderView({ answer: 'gusto', messageId });

      expect(messages()).toEqual([text]);
      expect(continueButton().getAttribute('aria-describedby')).not.toBeNull();
      expect(option(BY_TASTE).getAttribute('aria-checked')).toBe('true');
    });
  });

  // G2 § 4 and s2: the content scrolls and the footer stays, so its error shows without scrolling
  // at any scale (E03-3).
  it('keeps its footer, with the message and «Continuar», fixed at the bottom of the page', () => {
    renderView({ messageId: 'onboarding.error' });
    stylePage(CSS, styles);

    const footer = continueButton().parentElement;
    expect(footer?.contains(screen.getByRole('alert'))).toBe(true);
    expect(footer?.contains(screen.getByRole('radiogroup'))).toBe(false);
    const style = getComputedStyle(footer as HTMLElement);
    expect(style.position).toBe('sticky');
    expect(style.bottom).toBe('0px');
  });
});
