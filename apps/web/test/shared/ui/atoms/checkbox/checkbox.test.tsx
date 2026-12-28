import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps, ReactElement } from 'react';
import { describe, expect, it, vi } from 'vitest';

import { CodedError } from '../../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { Checkbox } from '../../../../../src/shared/ui/atoms/checkbox/checkbox';
import { errorsWhile } from '../../errors-while';
import { moduleCss, rulesOf } from '../../page-styles';

/** «Quiero empezar a usar Premium ya…», the checkbox of the order, right above its button (15b). */
const EXPRESS_REQUEST =
  'Quiero empezar a usar Premium ya. Sé que, si desisto en los 14 días, pagaré solo los días que haya tenido Premium.';

function renderCheckbox(checkbox: ReactElement) {
  render(<AppIntlProvider>{checkbox}</AppIntlProvider>);
  return screen.getByRole('checkbox');
}

/** The rules of the module, as jsdom parses them, each with its media query. */
const rules = () => rulesOf(moduleCss('atoms/checkbox/checkbox.module.css'));

function declared(selector: string, media?: string) {
  return rules().find((rule) => rule.selector === selector && rule.media === media)?.style;
}

// G2 § 0.2 and § 2 (Legal C-1), the board's `.cbx` and `.cbox`, and the PO's decisions of
// 17/11/2026 (D-CHECK, D-CONTROLSCALE, D-CONTROLSTATES and D-INACTIVE).
describe('Checkbox', () => {
  it('is a checkbox named by its text from the catalog', () => {
    const checkbox = renderCheckbox(<Checkbox labelId="pago.pedido.empezar_ya" />);

    expect(screen.getByRole('checkbox', { name: EXPRESS_REQUEST })).toBe(checkbox);
  });

  it('is a plain button, so the whole row is pressed and it never sends a form by accident', () => {
    const checkbox = renderCheckbox(<Checkbox labelId="pago.pedido.empezar_ya" />);

    expect(checkbox.tagName).toBe('BUTTON');
    expect(checkbox.getAttribute('type')).toBe('button');
    expect(checkbox.textContent).toBe(EXPRESS_REQUEST);
  });

  // G2 § 2: never checked in advance, as the express request of art. 98.8 asks.
  it('is not checked unless the page checks it, and then shows no check', () => {
    const checkbox = renderCheckbox(<Checkbox labelId="pago.pedido.empezar_ya" />);

    expect(checkbox.getAttribute('aria-checked')).toBe('false');
    expect(checkbox.querySelector('svg')).toBeNull();
  });

  // D-CHECK: Lucide's `check`, drawn with `Icon`, decorative because the state is already said.
  it('shows the check of Lucide when it is checked, out of its name', () => {
    const checkbox = renderCheckbox(
      <Checkbox labelId="pago.pedido.empezar_ya" checked onChange={vi.fn()} />,
    );
    const check = checkbox.querySelector('svg');

    expect(checkbox.getAttribute('aria-checked')).toBe('true');
    expect(check?.classList.contains('lucide-check')).toBe(true);
    expect(check?.closest('[aria-hidden="true"]')).not.toBeNull();
    expect(screen.getByRole('checkbox', { name: EXPRESS_REQUEST, checked: true })).toBe(checkbox);
  });

  it('tells the page the state that a press asks for, without changing on its own', () => {
    const onChange = vi.fn();
    const checkbox = renderCheckbox(
      <Checkbox labelId="pago.pedido.empezar_ya" onChange={onChange} />,
    );

    fireEvent.click(checkbox);

    expect(onChange).toHaveBeenCalledExactlyOnceWith(true);
    expect(checkbox.getAttribute('aria-checked')).toBe('false');
  });

  it('asks to be unchecked when it is pressed while checked', () => {
    const onChange = vi.fn();
    const checkbox = renderCheckbox(
      <Checkbox labelId="pago.pedido.empezar_ya" checked onChange={onChange} />,
    );

    fireEvent.click(checkbox);

    expect(onChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  // From the review of M1 tramo 8, as `TextField`: a state from the page that no press can change.
  describe('given its state with no way to tell the page of a press', () => {
    /** Props that only an untyped caller can send. */
    const untyped = (props: Record<string, unknown>) =>
      ({ labelId: 'pago.pedido.empezar_ya', ...props }) as unknown as ComponentProps<
        typeof Checkbox
      >;

    it.each([true, false])(
      'fails with a coded error when it gets checked=%s but no onChange',
      (checked) => {
        const stuck = untyped({ checked });

        expect(() => renderCheckbox(<Checkbox {...stuck} />)).toThrow(CodedError);
        expect(() => renderCheckbox(<Checkbox {...stuck} />)).toThrow(
          CODES.CHECKBOX_CHECKED_WITHOUT_ON_CHANGE,
        );
      },
    );

    it('stays unchecked and fails nothing when it is pressed with neither of the two', () => {
      const checkbox = renderCheckbox(<Checkbox labelId="pago.pedido.empezar_ya" />);

      expect(errorsWhile(() => fireEvent.click(checkbox))).toEqual([]);
      expect(checkbox.getAttribute('aria-checked')).toBe('false');
    });
  });

  // D-INACTIVE: like G2's focusable inactive button.
  describe('while inactive', () => {
    it('stays focusable, says that it is inactive, and does not change when pressed', () => {
      const onChange = vi.fn();
      const checkbox = renderCheckbox(
        <Checkbox labelId="pago.pedido.empezar_ya" inactive onChange={onChange} />,
      );

      checkbox.focus();
      fireEvent.click(checkbox);

      expect(document.activeElement).toBe(checkbox);
      expect(checkbox.hasAttribute('disabled')).toBe(false);
      expect(checkbox.getAttribute('aria-disabled')).toBe('true');
      expect(onChange).not.toHaveBeenCalled();
    });

    // G2 § 0.2, «Estados de los controles»: a dashed border of 1.5 `border.strong`, also on a box
    // whose own border is 2 px.
    it('looks like every inactive control: a dashed box on surface.alt, with text.secondary', () => {
      const box = declared('.checkbox[aria-disabled="true"] .box');

      expect(box?.getPropertyValue('border')).toBe(
        'var(--cc-border-width-control) dashed var(--cc-color-border-strong)',
      );
      expect(box?.getPropertyValue('background')).toBe('var(--cc-color-surface-alt)');
      expect(box?.getPropertyValue('color')).toBe('var(--cc-color-text-secondary)');
      expect(declared('.checkbox[aria-disabled="true"]')?.getPropertyValue('color')).toBe(
        'var(--cc-color-text-secondary)',
      );
    });
  });

  // D-CONTROLSCALE and G2 § 0.2: a box of `checkbox.size`, 1.5 rem, that grows with the text, with
  // its border and radius in px, and the whole row, in `body-sm`, as the touch area.
  it('draws its box and its row with the tokens of G1', () => {
    const box = declared('.box');
    const row = declared('.checkbox');

    expect(box?.getPropertyValue('width')).toBe('var(--cc-checkbox-size)');
    expect(box?.getPropertyValue('height')).toBe('var(--cc-checkbox-size)');
    expect(box?.getPropertyValue('border')).toBe(
      'var(--cc-checkbox-border-width) solid var(--cc-checkbox-border)',
    );
    expect(box?.getPropertyValue('border-radius')).toBe('var(--cc-checkbox-radius)');
    expect(box?.getPropertyValue('background')).toBe('var(--cc-checkbox-background)');
    expect(box?.getPropertyValue('color')).toBe('var(--cc-checkbox-check)');
    // D-CHECK: the check is drawn at `icon.size.xs`, 1 rem, because `Icon` is 1 em.
    expect(box?.getPropertyValue('font-size')).toBe('var(--cc-icon-size-xs)');
    expect(row?.getPropertyValue('min-height')).toBe('var(--cc-checkbox-hit-min-height)');
    expect(row?.getPropertyValue('gap')).toBe('var(--cc-space-stack-md)');
    expect(row?.getPropertyValue('font-size')).toBe('var(--cc-typography-body-sm-font-size)');
  });

  // D-CONTROLSTATES and D-STATETOKENS. jsdom has no `:hover` or `:active`, so these read the rules
  // of the module; `pnpm test:stories` checks them in Chromium.
  describe('on hover and when pressed', () => {
    const ACTIVE = ':not([aria-disabled="true"])';

    it('gives its box the hover border of a control, only with a pointer that can hover', () => {
      const hovering = rules().filter((rule) => rule.selector.includes(':hover'));

      expect(hovering.map(({ selector, media }) => [selector, media])).toEqual([
        [`.checkbox:hover${ACTIVE} .box`, '(hover: hover)'],
      ]);
      expect(hovering[0]?.style.getPropertyValue('border-color')).toBe(
        'var(--cc-color-control-border-hover)',
      );
    });

    it('gives its box the pressed border and sinks 1 px when pressed, after the hover', () => {
      const all = rules();
      const pressedBox = all.findIndex(
        (rule) => rule.selector === `.checkbox:active${ACTIVE} .box`,
      );

      expect(all[pressedBox]?.style.getPropertyValue('border-color')).toBe(
        'var(--cc-color-control-border-pressed)',
      );
      expect(pressedBox).toBeGreaterThan(all.findIndex((rule) => rule.selector.includes(':hover')));
      expect(declared(`.checkbox:active${ACTIVE}`)?.getPropertyValue('transform')).toBe(
        'translateY(var(--cc-button-pressed-offset))',
      );
    });
  });

  it('shows the focus ring of G1, wider in the 7:1 themes', () => {
    expect(declared('.checkbox:focus-visible')?.getPropertyValue('outline')).toBe(
      'var(--cc-focus-width) solid var(--cc-color-focus-ring)',
    );
    expect(
      declared('[data-contrast="more"] .checkbox:focus-visible')?.getPropertyValue('outline-width'),
    ).toBe('var(--cc-focus-width-contrast-more)');
  });
});

// «He revisado los ingredientes y los alérgenos» (D-ALLERGENCHECK): the page says what is wrong.
describe('Checkbox with an error', () => {
  it('says that it is not valid, and is described by the text of the page', () => {
    const checkbox = renderCheckbox(
      <Checkbox labelId="receta.revisar.casilla" errorTextId="why" />,
    );

    expect(checkbox.getAttribute('aria-invalid')).toBe('true');
    expect(checkbox.getAttribute('aria-describedby')).toBe('why');
    expect(declared('.checkbox[aria-invalid="true"] .box')?.getPropertyValue('border-color')).toBe(
      'var(--cc-color-status-error-border)',
    );
  });

  it('says neither without one', () => {
    const checkbox = renderCheckbox(<Checkbox labelId="receta.revisar.casilla" />);

    expect(checkbox.hasAttribute('aria-invalid')).toBe(false);
    expect(checkbox.hasAttribute('aria-describedby')).toBe(false);
  });

  it('is described by its help, out of its name, and also by its error', () => {
    const checkbox = renderCheckbox(
      <>
        <Checkbox
          labelId="alergeno.frutos_de_cascara"
          helpId="buscar.filtros.alergenos.frutos_de_cascara"
          errorTextId="why"
        />
        <p id="why">Mal</p>
      </>,
    );

    expect(screen.getByRole('checkbox', { name: 'frutos de cáscara' })).toBe(checkbox);
    const [help = '', error] = (checkbox.getAttribute('aria-describedby') ?? '').split(' ');
    expect(document.getElementById(help)?.textContent).toBe('nueces, almendras…');
    expect(error).toBe('why');
  });
});
