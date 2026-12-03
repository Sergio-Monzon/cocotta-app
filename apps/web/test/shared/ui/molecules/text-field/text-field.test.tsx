import { fireEvent, render, screen } from '@testing-library/react';
import type { ComponentProps, ReactElement, SyntheticEvent } from 'react';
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

/** The label of the password of c1, «Contraseña», and the name of the button inside the field. */
const PASSWORD = 'Contraseña';
const SHOW = 'Mostrar la contraseña';
/** A password of 15 characters or more, as its help text asks (D-PASSWORD15). */
const WRITTEN = 'caldo de pollo casero';

function renderField(field: ReactElement) {
  const view = render(<AppIntlProvider>{field}</AppIntlProvider>);
  return { ...view, input: screen.getByRole('textbox') };
}

/** A password field, which has no role of its own, found by its label, and the button inside it. */
function renderPassword(field: ReactElement) {
  const view = render(<AppIntlProvider>{field}</AppIntlProvider>);
  return {
    ...view,
    input: screen.getByLabelText<HTMLInputElement>(PASSWORD),
    button: screen.getByRole('button', { name: SHOW }),
  };
}

/** The attributes that the kind of a field sets, each `null` when the input does not have it. */
const KIND_ATTRIBUTES = [
  'type',
  'autocomplete',
  'inputmode',
  'autocapitalize',
  'autocorrect',
  'spellcheck',
] as const;

function kindAttributesOf(input: Element | null) {
  return Object.fromEntries(KIND_ATTRIBUTES.map((name) => [name, input?.getAttribute(name)]));
}

/** What plain text has: only its type, so the browser does as it always did. */
const PLAIN = {
  autocomplete: null,
  inputmode: null,
  autocapitalize: null,
  autocorrect: null,
  spellcheck: null,
} as const;

/** No capitals, no corrections and no marks of spelling: what is written is taken as it is. */
const AS_WRITTEN = { autocapitalize: 'none', autocorrect: 'off', spellcheck: 'false' } as const;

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
      // It takes the focus instead, so no rule moves it (G2 § 0.2). Only the button inside a
      // password field sinks, as a header icon button.
      const moving = all.filter((rule) => rule.style.getPropertyValue('transform') !== '');
      expect(moving.map(({ selector }) => selector)).toEqual(['.reveal:active']);
    });
  });

  // G2 § 15, «Puntos abiertos», and WCAG 1.3.5: the type and the purpose of each field of the
  // accounts, with the tokens of the autofill standard of HTML, so that the browser and the password
  // manager can fill it in. The address of the account is its username, so it is `username`, as
  // `current-password` is «for the account identified by the username field». The code of an
  // invitation is used once, so `off`; the alias is a `nickname`, «a screen name, a handle». No
  // field of the accounts takes capitals, corrections or marks of spelling: not even a password,
  // which is plain text while it shows.
  describe('of each kind', () => {
    it.each([
      ['text', 'moderacion.reporte.detalles', { type: 'text', ...PLAIN }],
      [
        'email',
        'cuenta.campo.correo',
        { type: 'email', autocomplete: 'username', inputmode: 'email', ...AS_WRITTEN },
      ],
      [
        'current-password',
        'cuenta.campo.contrasena',
        { type: 'password', autocomplete: 'current-password', inputmode: null, ...AS_WRITTEN },
      ],
      [
        'new-password',
        'cuenta.campo.contrasena',
        { type: 'password', autocomplete: 'new-password', inputmode: null, ...AS_WRITTEN },
      ],
      // Their labels come to the catalog with their screens, in T11.
      [
        'code',
        'moderacion.reporte.detalles',
        { type: 'text', autocomplete: 'off', inputmode: null, ...AS_WRITTEN },
      ],
      [
        'alias',
        'moderacion.reporte.detalles',
        { type: 'text', autocomplete: 'nickname', inputmode: null, ...AS_WRITTEN },
      ],
    ] as const)(
      'gives a field of the kind %s its attributes of HTML',
      (kind, labelId, expected) => {
        const { container } = render(
          <AppIntlProvider>
            <TextField labelId={labelId} kind={kind} />
          </AppIntlProvider>,
        );

        expect(kindAttributesOf(container.querySelector('input'))).toEqual(expected);
      },
    );

    it('is a field of plain text unless it is given a kind', () => {
      const { input } = renderField(<TextField {...DETAILS} />);

      expect(kindAttributesOf(input)).toEqual({ type: 'text', ...PLAIN });
    });

    // A kind can arrive untyped, from a control of Storybook or from data.
    it('fails with a coded error for a kind that it does not know', () => {
      const unknown = { ...DETAILS, kind: 'number' } as unknown as ComponentProps<typeof TextField>;

      expect(() => renderField(<TextField {...unknown} />)).toThrow(CodedError);
      expect(() => renderField(<TextField {...unknown} />)).toThrow(CODES.TEXT_FIELD_KIND_UNKNOWN);
    });

    it.each(['text', 'email', 'code', 'alias'] as const)(
      'gives a field of the kind %s no button',
      (kind) => {
        renderField(<TextField {...DETAILS} kind={kind} />);

        expect(screen.queryByRole('button')).toBeNull();
      },
    );
  });

  // D-PASSWORDEYE (PO, 3/12/2026) and G2 § 0.2, «Campo de texto»: a button with an eye inside each
  // password field, always named «Mostrar la contraseña», which says with `aria-pressed` whether
  // what is written shows.
  describe('for a password', () => {
    it.each(['current-password', 'new-password'] as const)(
      'hides what is written in a field of the kind %s, with a button that never starts pressed',
      (kind) => {
        const { input, button } = renderPassword(
          <TextField labelId="cuenta.campo.contrasena" kind={kind} />,
        );

        expect(input.type).toBe('password');
        expect(button.getAttribute('aria-pressed')).toBe('false');
      },
    );

    it('says which field it shows, and comes after it, as the end of its line', () => {
      const { input, button } = renderPassword(
        <TextField labelId="cuenta.campo.contrasena" kind="current-password" />,
      );

      expect(button.getAttribute('aria-controls')).toBe(input.id);
      expect(input.compareDocumentPosition(button)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    });

    it('keeps its name when it is pressed, and says that it is pressed', () => {
      const { button } = renderPassword(
        <TextField labelId="cuenta.campo.contrasena" kind="current-password" />,
      );

      fireEvent.click(button);
      expect(screen.getByRole('button', { name: SHOW, pressed: true })).toBe(button);

      fireEvent.click(button);
      expect(screen.getByRole('button', { name: SHOW, pressed: false })).toBe(button);
    });

    it('shows what is written and hides it again, never changing or clearing it', () => {
      const { input, button } = renderPassword(
        <TextField labelId="cuenta.campo.contrasena" kind="current-password" />,
      );
      fireEvent.change(input, { target: { value: WRITTEN } });

      fireEvent.click(button);
      const shown = screen.getByLabelText<HTMLInputElement>(PASSWORD);
      expect(shown).toBe(input);
      expect([shown.type, shown.value]).toEqual(['text', WRITTEN]);

      fireEvent.click(button);
      expect([input.type, input.value]).toEqual(['password', WRITTEN]);
    });

    it('tells the page of no change when it shows what is written', () => {
      const onChange = vi.fn();
      const { input, button } = renderPassword(
        <TextField
          labelId="cuenta.campo.contrasena"
          kind="new-password"
          value={WRITTEN}
          onChange={onChange}
        />,
      );

      fireEvent.click(button);
      fireEvent.click(button);

      expect(onChange).not.toHaveBeenCalled();
      expect(input.value).toBe(WRITTEN);
    });

    it('keeps the focus on itself when it is pressed', () => {
      const { button } = renderPassword(
        <TextField labelId="cuenta.campo.contrasena" kind="current-password" />,
      );
      button.focus();

      fireEvent.click(button);

      expect(document.activeElement).toBe(button);
    });

    it('never sends the form that the field is in', () => {
      const onSubmit = vi.fn((event: SyntheticEvent) => {
        event.preventDefault();
      });
      const { button } = renderPassword(
        <form onSubmit={onSubmit}>
          <TextField labelId="cuenta.campo.contrasena" kind="current-password" />
        </form>,
      );

      fireEvent.click(button);

      expect(onSubmit).not.toHaveBeenCalled();
      expect(button.getAttribute('type')).toBe('button');
    });

    it('draws the eye, and the eye crossed out while what is written shows', () => {
      const { button } = renderPassword(
        <TextField labelId="cuenta.campo.contrasena" kind="current-password" />,
      );
      const drawing = () =>
        [...(button.querySelector('svg')?.classList ?? [])].filter((name) =>
          name.startsWith('lucide-'),
        );

      expect(drawing()).toEqual(['lucide-eye']);
      fireEvent.click(button);
      expect(drawing()).toEqual(['lucide-eye-off']);
    });

    // G2 § 0.2: the end padding of the field becomes `size.touch.min`, the width of the button, so
    // that what is written never runs under it. jsdom has no layout: Chromium measures it.
    it('leaves the end of the field to its button, and only in a password field', () => {
      stylePage(moduleCss('molecules/text-field/text-field.module.css'), styles, {
        'size.touch.min': '44px',
        'space.stack-md': '12px',
      });
      const { input } = renderPassword(
        <TextField labelId="cuenta.campo.contrasena" kind="new-password" />,
      );
      const email = render(
        <AppIntlProvider>
          <TextField labelId="cuenta.campo.correo" kind="email" />
        </AppIntlProvider>,
      ).container.querySelector('input');
      const endPadding = (element: Element | null) =>
        getComputedStyle(element as HTMLElement).getPropertyValue('padding-inline-end');

      expect(endPadding(input)).toBe('44px');
      // A field with no button keeps the padding of `space.stack-md` on all four sides.
      expect(endPadding(email)).toBe('12px');
    });

    // D-HEADERICON and D-HEADERICONSTATE: as a header icon button, 44 × 44 at the end of the line
    // and in the middle of its height, in `text.primary` with its icon at `icon.size.md`, with no
    // color on hover and sinking 1 px when pressed, with the focus ring of G1 § 3.5.
    it('is drawn as a header icon button, at the end of the field and in the middle of its height', () => {
      const button = declared('.reveal');

      expect(button?.getPropertyValue('width')).toBe('var(--cc-size-touch-min)');
      expect(button?.getPropertyValue('height')).toBe('var(--cc-size-touch-min)');
      expect(button?.getPropertyValue('justify-self')).toBe('end');
      expect(button?.getPropertyValue('align-self')).toBe('center');
      expect(button?.getPropertyValue('margin-inline-end')).toBe('var(--cc-border-width-control)');
      expect(button?.getPropertyValue('color')).toBe('var(--cc-color-text-primary)');
      expect(button?.getPropertyValue('background-color')).toBe('transparent');
      expect(button?.getPropertyValue('font-size')).toBe('var(--cc-icon-size-md)');
      expect(declared('.reveal:active')?.getPropertyValue('transform')).toBe(
        'translateY(var(--cc-button-pressed-offset))',
      );
      expect(declared('.reveal:focus-visible')?.getPropertyValue('outline')).toBe(
        'var(--cc-focus-width) solid var(--cc-color-focus-ring)',
      );
      expect(
        declared('[data-contrast="more"] .reveal:focus-visible')?.getPropertyValue('outline-width'),
      ).toBe('var(--cc-focus-width-contrast-more)');
    });
  });
});
