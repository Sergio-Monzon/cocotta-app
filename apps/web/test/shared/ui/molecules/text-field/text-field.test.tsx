import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps, ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CodedError } from '../../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { TextField } from '../../../../../src/shared/ui/molecules/text-field/text-field';
import styles from '../../../../../src/shared/ui/molecules/text-field/text-field.module.css';
import { clearPageStyles, moduleCss, rulesOf, stylePage } from '../../page-styles';

/** «Detalles (opcional)» of G2's screen 14b, the report sheet, with its hint and its help text. */
const DETAILS = {
  labelId: 'moderacion.reporte.detalles',
  placeholderId: 'moderacion.reporte.detalles.placeholder',
  helpId: 'moderacion.reporte.detalles.ayuda',
  helpValues: { max: 500 },
} as const;

const HELP = 'Hasta 500 caracteres.';
const ERROR = 'Error: elige una opción para continuar.';

function renderField(field: ReactElement) {
  const view = render(<AppIntlProvider>{field}</AppIntlProvider>);
  return { ...view, input: screen.getByRole('textbox') };
}

/** The rules of the module, as jsdom parses them, each with its media query. */
const rules = () => rulesOf(moduleCss('molecules/text-field/text-field.module.css'));

function declared(selector: string, media?: string) {
  return rules().find((rule) => rule.selector === selector && rule.media === media)?.style;
}

afterEach(clearPageStyles);

// G2 § 1 and annex B, the board's `.field`, and the PO's decisions of 17/11/2026 (M1).
describe('TextField', () => {
  // D-FIELDLABEL: the field always has a label of the catalog, which is its accessible name.
  it('is a text box of one line, named by its label from the catalog', () => {
    const { input } = renderField(<TextField {...DETAILS} />);

    expect(screen.getByRole('textbox', { name: 'Detalles (opcional)' })).toBe(input);
    expect(input.tagName).toBe('INPUT');
    expect(input.getAttribute('type')).toBe('text');
  });

  it('keeps that name when its label is out of sight', () => {
    stylePage(moduleCss('molecules/text-field/text-field.module.css'), styles);

    const { input, container } = renderField(<TextField {...DETAILS} labelHidden />);
    const label = container.querySelector('label');

    expect(screen.getByRole('textbox', { name: 'Detalles (opcional)' })).toBe(input);
    expect(label?.textContent).toBe('Detalles (opcional)');
    // Out of sight, but in the page and in the accessibility tree.
    expect(getComputedStyle(label as HTMLElement)).toMatchObject({
      position: 'absolute',
      width: '1px',
      height: '1px',
      overflow: 'hidden',
    });
  });

  it('shows what to write as a hint, which is never its name', () => {
    const { input } = renderField(<TextField {...DETAILS} />);

    expect(input.getAttribute('placeholder')).toBe('Qué has visto y en qué paso');
    expect(screen.getByRole('textbox', { name: 'Detalles (opcional)' })).toBe(input);
  });

  it('is described by its help text, formatted with the values of its message', () => {
    const { input } = renderField(<TextField {...DETAILS} />);

    expect(screen.getByRole('textbox', { description: HELP })).toBe(input);
    expect(input.hasAttribute('aria-invalid')).toBe(false);
  });

  it('points to nothing when it has no help text and no error', () => {
    const { input } = renderField(<TextField labelId="moderacion.reporte.detalles" />);

    expect(input.hasAttribute('aria-describedby')).toBe(false);
    expect(input.hasAttribute('placeholder')).toBe(false);
  });

  it('shows the text that it holds, and tells the page what is written', () => {
    const onChange = vi.fn();
    const { input } = renderField(
      <TextField {...DETAILS} value="La salsa" onChange={onChange} name="detalles" />,
    );

    fireEvent.change(input, { target: { value: 'La salsa se cortó' } });

    expect(input.getAttribute('name')).toBe('detalles');
    expect(onChange).toHaveBeenCalledExactlyOnceWith('La salsa se cortó');
  });

  it('starts with a text when it is given one, and lets a person change it', () => {
    const { input } = renderField(<TextField {...DETAILS} defaultValue="En el paso 3" />);

    fireEvent.change(input, { target: { value: 'En el paso 4' } });

    expect((input as HTMLInputElement).value).toBe('En el paso 4');
  });

  // From the review of M1 tramo 7. The types already refuse both mistakes, but props can arrive
  // untyped, from a control of Storybook or from data. React would only warn, and then either keep a
  // text that nobody can change or drop one of the two texts.
  describe('given the text that it holds in two ways at once', () => {
    /** Props that only an untyped caller can send. */
    const untyped = (props: Record<string, unknown>) =>
      ({ ...DETAILS, ...props }) as unknown as ComponentProps<typeof TextField>;

    it('fails with a coded error when it gets a value and a text to start with', () => {
      const both = untyped({ value: 'La salsa', defaultValue: 'En el paso 3', onChange: vi.fn() });

      expect(() => renderField(<TextField {...both} />)).toThrow(CodedError);
      expect(() => renderField(<TextField {...both} />)).toThrow(
        CODES.TEXT_FIELD_VALUE_AND_DEFAULT_VALUE,
      );
    });

    it('fails with a coded error when it gets a value but no way to tell the page of a change', () => {
      const stuck = untyped({ value: 'La salsa' });

      expect(() => renderField(<TextField {...stuck} />)).toThrow(CodedError);
      expect(() => renderField(<TextField {...stuck} />)).toThrow(
        CODES.TEXT_FIELD_VALUE_WITHOUT_ON_CHANGE,
      );
    });
  });

  // D-FIELDLIMIT (PO, 17/11/2026): the details of 14b take 500 characters at most, and the browser
  // stops there, so the limit cannot be passed and needs no error message.
  it('takes no more characters than its limit, the one its help text gives', () => {
    const { input } = renderField(<TextField {...DETAILS} maxLength={500} />);

    expect((input as HTMLInputElement).maxLength).toBe(500);
    expect(screen.getByRole('textbox', { description: HELP })).toBe(input);
  });

  it('sets no limit unless it is given one', () => {
    const { input } = renderField(<TextField {...DETAILS} />);

    expect(input.hasAttribute('maxlength')).toBe(false);
  });

  // D-CONTROLSTATES: G2's inactive control, which keeps the focus (G2 § 0.2, 15e).
  describe('while inactive', () => {
    it('stays focusable, says that it is inactive, and cannot be written in', () => {
      const { input } = renderField(<TextField {...DETAILS} inactive />);

      input.focus();

      expect(document.activeElement).toBe(input);
      expect(input.hasAttribute('disabled')).toBe(false);
      expect(input.getAttribute('aria-disabled')).toBe('true');
      expect((input as HTMLInputElement).readOnly).toBe(true);
    });

    // D-INACTIVE (PO, 17/11/2026): like every focusable inactive control, the button among them.
    it('looks like every inactive control: a dashed border on surface.alt, with text.secondary', () => {
      const inactive = declared('.input[aria-disabled="true"]');

      expect(inactive?.getPropertyValue('border-style')).toBe('dashed');
      expect(inactive?.getPropertyValue('background')).toBe('var(--cc-color-surface-alt)');
      expect(inactive?.getPropertyValue('color')).toBe('var(--cc-color-text-secondary)');
      // The hint keeps its own color, which is already text.secondary.
      expect(declared('.input[aria-disabled="true"]::placeholder')).toBeUndefined();
      expect(declared('.input::placeholder')?.getPropertyValue('color')).toBe(
        'var(--cc-color-text-secondary)',
      );
    });
  });

  // D-FIELDERROR: the error is said in text, under the field, and not only with the border.
  describe('with an error', () => {
    it('says that it is wrong, and is described by its help text and then by the error', () => {
      const { input } = renderField(<TextField {...DETAILS} errorId="onboarding.error" />);

      expect(input.getAttribute('aria-invalid')).toBe('true');
      expect(screen.getByRole('textbox', { description: `${HELP} ${ERROR}` })).toBe(input);
    });

    it('is described by the error alone when it has no help text', () => {
      renderField(<TextField labelId="moderacion.reporte.detalles" errorId="onboarding.error" />);

      expect(screen.getByRole('textbox', { description: ERROR })).toBeDefined();
    });

    it('announces the error in the live region that was on the page before it', () => {
      const { rerender } = renderField(<TextField {...DETAILS} />);
      const region = screen.getByRole('alert');
      expect(region.textContent).toBe('');

      rerender(
        <AppIntlProvider>
          <TextField {...DETAILS} errorId="onboarding.error" />
        </AppIntlProvider>,
      );

      expect(screen.getByRole('alert')).toBe(region);
      expect(region.textContent).toBe(ERROR);
    });

    it('takes the border of the error state of G1, and keeps the text in text.primary', () => {
      const invalid = declared('.input[aria-invalid="true"]');

      expect(invalid?.getPropertyValue('border-color')).toBe('var(--cc-color-status-error-border)');
      expect(invalid?.getPropertyValue('color')).toBe('');
      expect(declared('.input')?.getPropertyValue('color')).toBe('var(--cc-color-text-primary)');
    });
  });

  // D-CONTROLSTATES and D-STATETOKENS. jsdom has no `:hover` or `:active`, so these read the rules of
  // the module; `pnpm test:stories` checks the colors in Chromium and `tools/check-contrast.mjs`
  // their contrast.
  describe('on hover and when pressed', () => {
    const EXCEPT = ':not([aria-disabled="true"]):not([aria-invalid="true"])';

    it('takes the hover border of a control, only with a pointer that can hover', () => {
      const hovering = rules().filter((rule) => rule.selector.includes(':hover'));

      expect(hovering.map(({ selector, media }) => [selector, media])).toEqual([
        [`.input:hover${EXCEPT}`, '(hover: hover)'],
      ]);
      expect(hovering[0]?.style.getPropertyValue('border-color')).toBe(
        'var(--cc-color-control-border-hover)',
      );
    });

    it('takes the pressed border when pressed, also under the pointer, and does not sink', () => {
      const all = rules();
      const pressed = all.findIndex((rule) => rule.selector === `.input:active${EXCEPT}`);

      expect(all[pressed]?.style.getPropertyValue('border-color')).toBe(
        'var(--cc-color-control-border-pressed)',
      );
      expect(pressed).toBeGreaterThan(all.findIndex((rule) => rule.selector.includes(':hover')));
      // It takes the focus instead, so no rule moves it (G2 § 0.2).
      expect(all.filter((rule) => rule.style.getPropertyValue('transform') !== '')).toEqual([]);
    });
  });
});
