import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { FormattedMessage } from 'react-intl';
import { describe, expect, it, vi } from 'vitest';

import { CodedError } from '../../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import {
  OnboardingOptions,
  type OnboardingOption,
} from '../../../../../src/shared/ui/molecules/onboarding-options/onboarding-options';
import { moduleCss, rulesOf } from '../../page-styles';

/** The two options of the question of G2's onboarding (17a and 17b), in their fixed order. */
const OPTIONS: readonly OnboardingOption[] = [
  {
    value: 'gusto',
    labelId: 'onboarding.opcion',
    helpId: 'onboarding.opcion.ayuda',
    values: { o: 'gusto' },
  },
  {
    value: 'diario',
    labelId: 'onboarding.opcion',
    helpId: 'onboarding.opcion.ayuda',
    values: { o: 'diario' },
  },
];

const QUESTION = '¿Cómo sueles cocinar?';
const LEISURE = 'Cocino por gusto o de vez en cuando';
const DAILY = 'Cocino a diario o de forma profesional';

interface Props {
  value?: string;
  onChange?: (value: string) => void;
  inactive?: boolean;
  options?: readonly OnboardingOption[];
}

/** The question of the screen, its title, and the options that it names. */
function renderQuestion({ options = OPTIONS, ...props }: Props = {}) {
  render(
    <AppIntlProvider>
      <h1 id="question">
        <FormattedMessage id="onboarding.pregunta" />
      </h1>
      <OnboardingOptions aria-labelledby="question" options={options} {...props} />
    </AppIntlProvider>,
  );
  const [leisure, daily] = screen.getAllByRole('radio');
  if (leisure === undefined || daily === undefined) throw new Error('Two options expected');
  return { leisure, daily };
}

/** The rules of the module, as jsdom parses them, each with its media query. */
const rules = () =>
  rulesOf(moduleCss('molecules/onboarding-options/onboarding-options.module.css'));

function declared(selector: string, media?: string) {
  return rules().find((rule) => rule.selector === selector && rule.media === media)?.style;
}

/** A value with its spaces and line breaks collapsed, and none inside its parentheses. */
const oneLine = (value = '') =>
  value.replaceAll(/\s+/g, ' ').replaceAll('( ', '(').replaceAll(' )', ')');

// G2 § 0.2 and § 4 (PR-17), the board's `.opt`, `.rdot` and 17a-17b, and the PO's decisions of
// 17/11/2026 (D-CONTROLSIZES, D-CONTROLSCALE, D-SPACING14, D-CONTROLSTATES and D-INACTIVE).
describe('OnboardingOptions', () => {
  it('is a required radio group named by the question of the screen', () => {
    renderQuestion();

    const group = screen.getByRole('radiogroup', { name: QUESTION });
    expect(group.getAttribute('aria-required')).toBe('true');
  });

  it('has one radio per option, named by its title and described by its help, in their order', () => {
    const { leisure, daily } = renderQuestion();

    expect(
      screen.getByRole('radio', {
        name: LEISURE,
        description: 'Recetas para disfrutar sin prisa.',
      }),
    ).toBe(leisure);
    expect(
      screen.getByRole('radio', { name: DAILY, description: 'Lo rápido y lo práctico, primero.' }),
    ).toBe(daily);
  });

  it('describes nothing when an option has no help text', () => {
    renderQuestion({
      options: OPTIONS.map(({ value, labelId, values }) => ({ value, labelId, values })),
    });

    for (const radio of screen.getAllByRole('radio')) {
      expect(radio.hasAttribute('aria-describedby')).toBe(false);
    }
  });

  it('is made of plain buttons, so that no option ever sends a form by accident', () => {
    const { leisure } = renderQuestion();

    expect(leisure.tagName).toBe('BUTTON');
    expect(leisure.getAttribute('type')).toBe('button');
  });

  // UXP-6 and G2 § 4: nothing preselected nor recommended.
  it('has none chosen until the person chooses, and the Tab key stops at the first one', () => {
    const { leisure, daily } = renderQuestion();

    expect(screen.queryByRole('radio', { checked: true })).toBeNull();
    expect(leisure.tabIndex).toBe(0);
    expect(daily.tabIndex).toBe(-1);
  });

  it('tells the page the option that a press chooses, without changing on its own', () => {
    const onChange = vi.fn();
    const { daily } = renderQuestion({ onChange });

    fireEvent.click(daily);

    expect(onChange).toHaveBeenCalledExactlyOnceWith('diario');
    expect(daily.getAttribute('aria-checked')).toBe('false');
  });

  it('shows the chosen option, which becomes the stop of the Tab key', () => {
    const { leisure, daily } = renderQuestion({ value: 'diario' });

    expect(screen.getByRole('radio', { checked: true, name: DAILY })).toBe(daily);
    expect(leisure.getAttribute('aria-checked')).toBe('false');
    expect(daily.tabIndex).toBe(0);
    expect(leisure.tabIndex).toBe(-1);
  });

  it('does not choose again the option that is already chosen, as a native radio', () => {
    const onChange = vi.fn();
    const { daily } = renderQuestion({ value: 'diario', onChange });

    fireEvent.click(daily);

    expect(onChange).not.toHaveBeenCalled();
  });

  // WAI-ARIA's radio group: the arrow keys move to the next or previous option, round the ends,
  // and choose it.
  it('moves to the next option with the down and right arrows and chooses it, round the end', () => {
    const onChange = vi.fn();
    const { leisure, daily } = renderQuestion({ onChange });

    leisure.focus();
    fireEvent.keyDown(leisure, { key: 'ArrowDown' });
    expect(document.activeElement).toBe(daily);
    fireEvent.keyDown(daily, { key: 'ArrowRight' });
    expect(document.activeElement).toBe(leisure);

    expect(onChange.mock.calls).toEqual([['diario'], ['gusto']]);
  });

  it('moves to the previous option with the up and left arrows and chooses it, round the start', () => {
    const onChange = vi.fn();
    const { leisure, daily } = renderQuestion({ onChange });

    leisure.focus();
    fireEvent.keyDown(leisure, { key: 'ArrowUp' });
    expect(document.activeElement).toBe(daily);
    fireEvent.keyDown(daily, { key: 'ArrowLeft' });
    expect(document.activeElement).toBe(leisure);

    expect(onChange.mock.calls).toEqual([['diario'], ['gusto']]);
  });

  // From the review of M1 tramo 8: what the group needs to be a question that can be answered.
  describe('given options that cannot make a question', () => {
    /** The question of the screen with some options, without asking for two radios. */
    const renderWith = (options: readonly OnboardingOption[]) =>
      render(
        <AppIntlProvider>
          <h1 id="question">
            <FormattedMessage id="onboarding.pregunta" />
          </h1>
          <OnboardingOptions aria-labelledby="question" options={options} />
        </AppIntlProvider>,
      );

    it('fails with a coded error when it has no options, because the question has no answer', () => {
      expect(() => renderWith([])).toThrow(CodedError);
      expect(() => renderWith([])).toThrow(CODES.ONBOARDING_OPTIONS_EMPTY);
    });

    // `onboarding.opcion` has no text for a value that its `select` does not know, so the radio
    // would have no name.
    it('fails with a coded error when the catalog gives an option no text, instead of an unnamed radio', () => {
      const unnamed: readonly OnboardingOption[] = [
        ...OPTIONS,
        { value: 'nunca', labelId: 'onboarding.opcion', values: { o: 'nunca' } },
      ];

      expect(() => renderWith(unnamed)).toThrow(CodedError);
      expect(() => renderWith(unnamed)).toThrow(CODES.ONBOARDING_OPTION_UNNAMED);
    });
  });

  describe('with a single option', () => {
    function renderSingle(props: Props = {}) {
      render(
        <AppIntlProvider>
          <h1 id="question">
            <FormattedMessage id="onboarding.pregunta" />
          </h1>
          <OnboardingOptions aria-labelledby="question" options={OPTIONS.slice(0, 1)} {...props} />
        </AppIntlProvider>,
      );
      return screen.getByRole('radio', { name: LEISURE });
    }

    it('is still a required group with one stop of the Tab key, on its option', () => {
      const only = renderSingle();

      expect(screen.getByRole('radiogroup', { name: QUESTION })).toBeDefined();
      expect(screen.getAllByRole('radio')).toEqual([only]);
      expect(only.tabIndex).toBe(0);
    });

    it('chooses its option with a press, and with an arrow, which keeps the focus on it', () => {
      const onChange = vi.fn();
      const only = renderSingle({ onChange });

      only.focus();
      fireEvent.keyDown(only, { key: 'ArrowDown' });
      expect(document.activeElement).toBe(only);
      fireEvent.click(only);

      expect(onChange.mock.calls).toEqual([['gusto'], ['gusto']]);
    });

    it('does not choose it again once it is chosen', () => {
      const onChange = vi.fn();
      const only = renderSingle({ value: 'gusto', onChange });

      fireEvent.keyDown(only, { key: 'ArrowUp' });
      fireEvent.click(only);

      expect(onChange).not.toHaveBeenCalled();
      expect(only.getAttribute('aria-checked')).toBe('true');
    });
  });

  it('keeps the page from scrolling with the arrows it uses, and leaves other keys alone', () => {
    const { leisure } = renderQuestion();
    const arrow = createEvent.keyDown(leisure, { key: 'ArrowDown' });
    const tab = createEvent.keyDown(leisure, { key: 'Tab' });

    fireEvent(leisure, arrow);
    fireEvent(leisure, tab);

    expect(arrow.defaultPrevented).toBe(true);
    expect(tab.defaultPrevented).toBe(false);
  });

  // D-INACTIVE: like G2's focusable inactive button.
  describe('while inactive', () => {
    it('keeps every option focusable and inactive, and chooses nothing when pressed', () => {
      const onChange = vi.fn();
      const { leisure, daily } = renderQuestion({ inactive: true, onChange });

      daily.focus();
      fireEvent.click(daily);

      expect(document.activeElement).toBe(daily);
      for (const radio of [leisure, daily]) {
        expect(radio.hasAttribute('disabled')).toBe(false);
        expect(radio.getAttribute('aria-disabled')).toBe('true');
      }
      expect(onChange).not.toHaveBeenCalled();
    });

    it('lets the arrows move between the options, so they can all be read, and chooses nothing', () => {
      const onChange = vi.fn();
      const { leisure, daily } = renderQuestion({ inactive: true, onChange });

      leisure.focus();
      fireEvent.keyDown(leisure, { key: 'ArrowDown' });

      expect(document.activeElement).toBe(daily);
      expect(onChange).not.toHaveBeenCalled();
    });

    it('looks like every inactive control: dashed on surface.alt, with text.secondary', () => {
      const inactive = declared('.option[aria-disabled="true"]');

      expect(inactive?.getPropertyValue('border-style')).toBe('dashed');
      expect(inactive?.getPropertyValue('border-width')).toBe(
        'var(--cc-onboarding-option-border-width)',
      );
      expect(inactive?.getPropertyValue('border-color')).toBe('var(--cc-color-border-strong)');
      expect(inactive?.getPropertyValue('background')).toBe('var(--cc-color-surface-alt)');
      expect(inactive?.getPropertyValue('color')).toBe('var(--cc-color-text-secondary)');
      expect(
        declared('.option[aria-disabled="true"] .dot::after')?.getPropertyValue('background'),
      ).toBe('var(--cc-color-text-secondary)');
    });
  });

  // G2 § 0.2 and § 4: a card of 96 pt at least, `surface.raised` with a border of 1.5
  // `border.strong`, the radio in rem (D-CONTROLSCALE) and `space.stack-md` before the text.
  it('draws each option as a card with the tokens of G1', () => {
    const option = declared('.option');
    const dot = declared('.dot');

    expect(declared('.group')?.getPropertyValue('gap')).toBe('var(--cc-space-stack-md)');
    expect(option?.getPropertyValue('min-height')).toBe('var(--cc-onboarding-option-min-height)');
    expect(option?.getPropertyValue('padding')).toBe('var(--cc-space-stack-lg)');
    expect(option?.getPropertyValue('border')).toBe(
      'var(--cc-onboarding-option-border-width) solid var(--cc-color-border-strong)',
    );
    expect(option?.getPropertyValue('border-radius')).toBe('var(--cc-onboarding-option-radius)');
    expect(option?.getPropertyValue('background')).toBe('var(--cc-color-surface-raised)');
    expect(option?.getPropertyValue('gap')).toBe('var(--cc-space-stack-md)');
    expect(dot?.getPropertyValue('width')).toBe('var(--cc-radio-size)');
    expect(dot?.getPropertyValue('height')).toBe('var(--cc-radio-size)');
    expect(dot?.getPropertyValue('border')).toBe(
      'var(--cc-radio-border-width) solid var(--cc-color-border-strong)',
    );
    expect(declared('.title')?.getPropertyValue('font-weight')).toBe(
      'var(--cc-font-weight-semibold)',
    );
    expect(declared('.help')?.getPropertyValue('color')).toBe('var(--cc-color-text-secondary)');
  });

  // G2 § 0.2 and the board's `.opt.on`: chosen, a border of 2.5 in the brand and a dot, so that it
  // does not depend on color, with less padding, so the card keeps its size.
  it('draws the chosen option with a wider brand border, its dot and the padding that keeps its size', () => {
    const chosen = declared('.option[aria-checked="true"]');

    expect(chosen?.getPropertyValue('border-width')).toBe(
      'var(--cc-onboarding-option-border-width-selected)',
    );
    expect(chosen?.getPropertyValue('border-color')).toBe('var(--cc-color-brand-primary-border)');
    // On one line, whatever line breaks the formatter gives the `calc()`.
    expect(oneLine(chosen?.getPropertyValue('padding'))).toBe(
      'calc(var(--cc-space-stack-lg) - (var(--cc-onboarding-option-border-width-selected) - var(--cc-onboarding-option-border-width)))',
    );
    expect(declared('.option[aria-checked="true"] .dot')?.getPropertyValue('border-color')).toBe(
      'var(--cc-color-brand-primary-border)',
    );
    const dot = declared('.option[aria-checked="true"] .dot::after');
    expect(dot?.getPropertyValue('width')).toBe('var(--cc-radio-dot-size)');
    expect(dot?.getPropertyValue('background')).toBe('var(--cc-color-brand-primary-text)');
  });

  // D-CONTROLSTATES and D-STATETOKENS. jsdom has no `:hover` or `:active`, so these read the rules
  // of the module; `pnpm test:stories` checks them in Chromium.
  describe('on hover and when pressed', () => {
    const OPEN = ':not([aria-disabled="true"]):not([aria-checked="true"])';

    it('gives an option that is not chosen the hover border of a control, only with a pointer that can hover', () => {
      const hovering = rules().filter((rule) => rule.selector.includes(':hover'));

      expect(hovering.map(({ selector, media }) => [selector, media])).toEqual([
        [`.option:hover${OPEN}`, '(hover: hover)'],
      ]);
      expect(hovering[0]?.style.getPropertyValue('border-color')).toBe(
        'var(--cc-color-control-border-hover)',
      );
    });

    it('gives it the pressed border when pressed, after the hover, and sinks every active option 1 px', () => {
      const all = rules();
      const pressed = all.findIndex((rule) => rule.selector === `.option:active${OPEN}`);

      expect(all[pressed]?.style.getPropertyValue('border-color')).toBe(
        'var(--cc-color-control-border-pressed)',
      );
      expect(pressed).toBeGreaterThan(all.findIndex((rule) => rule.selector.includes(':hover')));
      expect(
        declared('.option:active:not([aria-disabled="true"])')?.getPropertyValue('transform'),
      ).toBe('translateY(var(--cc-button-pressed-offset))');
    });
  });

  it('shows the focus ring of G1, wider in the 7:1 themes', () => {
    expect(declared('.option:focus-visible')?.getPropertyValue('outline')).toBe(
      'var(--cc-focus-width) solid var(--cc-color-focus-ring)',
    );
    expect(
      declared('[data-contrast="more"] .option:focus-visible')?.getPropertyValue('outline-width'),
    ).toBe('var(--cc-focus-width-contrast-more)');
  });

  // G2 17a: the error of an unanswered question goes in the footer, above «Continuar», which it
  // describes. The options never look wrong.
  it('has no error look of its own', () => {
    expect(rules().filter((rule) => rule.selector.includes('invalid'))).toEqual([]);
  });
});
