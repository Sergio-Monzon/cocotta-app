import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { CodedError } from '../../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import {
  RadioGroup,
  type RadioOption,
} from '../../../../../src/shared/ui/molecules/radio-group/radio-group';
import { moduleCss, rulesOf } from '../../page-styles';

/** The contrast of ACC-1 (G2 § 14), with «Sistema» first, by the values that the page keeps. */
const CONTRAST: readonly RadioOption<string>[] = [
  { value: 'system', labelId: 'accesibilidad.contraste.opcion', labelValues: { o: 'sistema' } },
  { value: 'normal', labelId: 'accesibilidad.contraste.opcion', labelValues: { o: 'normal' } },
  { value: 'more', labelId: 'accesibilidad.contraste.opcion', labelValues: { o: 'mas' } },
];

/** The steps of the text size (D-ACCSIZE), whose values are numbers. */
const SIZES: readonly RadioOption<number>[] = [1, 1.25, 1.5, 1.75, 2].map((escala) => ({
  value: escala,
  labelId: 'accesibilidad.tamano.opcion',
  labelValues: { escala },
}));

function renderContrast(
  props: Partial<{
    value: string;
    onChange: (value: string) => void;
    options: readonly RadioOption<string>[];
    help: boolean;
    columns: boolean;
  }> = {},
) {
  const { value = 'system', onChange = vi.fn(), options = CONTRAST, help = true, columns } = props;
  return render(
    <AppIntlProvider>
      <RadioGroup
        legendId="accesibilidad.contraste"
        helpId={help ? 'accesibilidad.contraste.ayuda' : undefined}
        options={options}
        value={value}
        onChange={onChange}
        columns={columns}
      />
    </AppIntlProvider>,
  );
}

const group = () => screen.getByRole('group', { name: 'Contraste' });
const radio = (name: string) => screen.getByRole<HTMLInputElement>('radio', { name });

/** The rules of the module, as jsdom parses them, each with its media query. */
const rules = () => rulesOf(moduleCss('molecules/radio-group/radio-group.module.css'));

function declared(selector: string, media?: string) {
  return rules().find((rule) => rule.selector === selector && rule.media === media)?.style;
}

// G2 § 14 (D-ACCSHEET) and the motives of 14b: a native radio group in a `fieldset`, named by its
// `legend` and described by its help line, with a row of 44 px or more for each option.
describe('RadioGroup', () => {
  it('is a group named by its legend and described by its help line', () => {
    renderContrast();

    expect(group().tagName).toBe('FIELDSET');
    // jsdom computes no accessible descriptions, so the test follows the id.
    const help = document.getElementById(group().getAttribute('aria-describedby') ?? '');
    expect(help?.textContent).toBe(
      'Con «Más contraste», los textos y los bordes destacan más sobre el fondo.',
    );
  });

  it('describes nothing without a help line', () => {
    renderContrast({ help: false });

    expect(group().hasAttribute('aria-describedby')).toBe(false);
  });

  it('has one native radio per option, named by its text, in their order', () => {
    renderContrast();

    const radios = within(group()).getAllByRole<HTMLInputElement>('radio');
    expect(radios.map((each) => each.labels?.[0]?.textContent)).toEqual([
      'Sistema',
      'Normal',
      'Más contraste',
    ]);
    expect(radios.every((each) => each.type === 'radio')).toBe(true);
  });

  it('makes one native group of its radios, so the Tab key stops once and the arrows choose', () => {
    render(
      <AppIntlProvider>
        <RadioGroup
          legendId="accesibilidad.contraste"
          options={CONTRAST}
          value="system"
          onChange={vi.fn()}
        />
        <RadioGroup
          legendId="accesibilidad.tema"
          options={[
            { value: 'light', labelId: 'accesibilidad.tema.opcion', labelValues: { o: 'claro' } },
          ]}
          value="light"
          onChange={vi.fn()}
        />
      </AppIntlProvider>,
    );

    const [system, normal, more, light] = screen.getAllByRole<HTMLInputElement>('radio');
    expect(system?.name).not.toBe('');
    expect([normal?.name, more?.name]).toEqual([system?.name, system?.name]);
    expect(light?.name).not.toBe(system?.name);
  });

  it('shows the option that the page keeps as the chosen one', () => {
    renderContrast({ value: 'more' });

    expect(radio('Más contraste').checked).toBe(true);
    expect(radio('Sistema').checked).toBe(false);
  });

  it('tells the page the value of the option that a press chooses, without changing on its own', () => {
    const onChange = vi.fn();
    renderContrast({ onChange });

    fireEvent.click(radio('Normal'));

    expect(onChange).toHaveBeenCalledExactlyOnceWith('normal');
  });

  it('does not choose again the option that is already chosen, as a native radio', () => {
    const onChange = vi.fn();
    renderContrast({ value: 'normal', onChange });

    fireEvent.click(radio('Normal'));

    expect(onChange).not.toHaveBeenCalled();
  });

  it('writes number values as percentages with Intl, and hands back the number', () => {
    const onChange = vi.fn();
    render(
      <AppIntlProvider>
        <RadioGroup legendId="accesibilidad.tamano" options={SIZES} value={1} onChange={onChange} />
      </AppIntlProvider>,
    );

    // es-ES writes a no-break space before «%».
    expect(
      screen.getAllByRole<HTMLInputElement>('radio').map((each) => each.labels?.[0]?.textContent),
    ).toEqual(['100 %', '125 %', '150 %', '175 %', '200 %']);

    fireEvent.click(screen.getByRole('radio', { name: '150 %' }));
    expect(onChange).toHaveBeenCalledExactlyOnceWith(1.5);
  });

  it('puts its options in columns only when the page asks for it', () => {
    const optionsOf = () => radio('Más contraste').closest('label')?.parentElement?.className;
    const { unmount } = renderContrast({});
    const plain = optionsOf();
    unmount();
    renderContrast({ columns: true });

    expect(optionsOf()).not.toBe(plain);
    expect(declared('.columns')?.gridTemplateColumns).toContain('auto-fit');
  });

  describe('given options that cannot make a group', () => {
    it('throws with no options', () => {
      expect(() => renderContrast({ options: [] })).toThrow(CODES.RADIO_GROUP_EMPTY);
      expect(() => renderContrast({ options: [] })).toThrow(CodedError);
    });

    it('throws when the catalog leaves the text of an option empty', () => {
      const unnamed = [
        ...CONTRAST,
        { value: 'other', labelId: 'accesibilidad.contraste.opcion', labelValues: { o: 'x' } },
      ] as const;

      expect(() => renderContrast({ options: unnamed })).toThrow(CODES.RADIO_GROUP_OPTION_UNNAMED);
    });
  });

  // G2 § 14: a `fieldset` with no border, its `legend` in `label` and its help in `caption`, in
  // `text.secondary`, at `space.stack-2xs`; the options start at `space.stack-xs`.
  it('draws the legend, the help line and the rows with the tokens of G1', () => {
    expect(declared('.group')?.getPropertyValue('border-style')).toBe('none');
    expect(declared('.group')?.getPropertyValue('padding')).toBe('0px');
    expect(declared('.legend')?.getPropertyValue('font-size')).toBe(
      'var(--cc-typography-label-font-size)',
    );
    expect(declared('.legend')?.getPropertyValue('font-weight')).toBe(
      'var(--cc-typography-label-font-weight)',
    );
    expect(declared('.help')?.getPropertyValue('margin-top')).toBe('var(--cc-space-stack-2xs)');
    expect(declared('.help')?.getPropertyValue('color')).toBe('var(--cc-color-text-secondary)');
    expect(declared('.help')?.getPropertyValue('font-size')).toBe(
      'var(--cc-typography-caption-font-size)',
    );
    expect(declared('.options')?.getPropertyValue('margin-top')).toBe('var(--cc-space-stack-xs)');

    const option = declared('.option');
    expect(option?.getPropertyValue('min-height')).toBe('var(--cc-size-touch-min)');
    expect(option?.getPropertyValue('gap')).toBe('var(--cc-space-stack-md)');
    expect(option?.getPropertyValue('font-size')).toBe('var(--cc-typography-body-font-size)');
    expect(option?.getPropertyValue('color')).toBe('var(--cc-color-text-primary)');
  });

  // The radio of G2: `radio.size`, a ring of `radio.border-width` in `border.strong` and, chosen,
  // the brand ring with the dot of `radio.dot-size` in `brand.primary-text`, as the onboarding option.
  it('draws the radio, and the chosen one with its brand ring and its dot', () => {
    const ring = declared('.radio');
    expect(ring?.getPropertyValue('appearance')).toBe('none');
    expect(ring?.getPropertyValue('width')).toBe('var(--cc-radio-size)');
    expect(ring?.getPropertyValue('height')).toBe('var(--cc-radio-size)');
    expect(ring?.getPropertyValue('border')).toBe(
      'var(--cc-radio-border-width) solid var(--cc-color-border-strong)',
    );
    expect(declared('.radio:checked')?.getPropertyValue('border-color')).toBe(
      'var(--cc-color-brand-primary-border)',
    );
    const dot = declared('.radio:checked::before');
    expect(dot?.getPropertyValue('width')).toBe('var(--cc-radio-dot-size)');
    expect(dot?.getPropertyValue('height')).toBe('var(--cc-radio-dot-size)');
    expect(dot?.getPropertyValue('background')).toBe('var(--cc-color-brand-primary-text)');
  });

  // D-CONTROLSTATES and D-STATETOKENS, read as rules: jsdom has no `:hover` or `:active`.
  it('gives the ring of an option that is not chosen the borders of a control, and sinks the row', () => {
    const all = rules();
    const hover = all.findIndex(
      (rule) =>
        rule.selector === '.option:hover .radio:not(:checked)' && rule.media === '(hover: hover)',
    );
    const pressed = all.findIndex(
      (rule) => rule.selector === '.option:active .radio:not(:checked)',
    );

    expect(all[hover]?.style.getPropertyValue('border-color')).toBe(
      'var(--cc-color-control-border-hover)',
    );
    expect(all[pressed]?.style.getPropertyValue('border-color')).toBe(
      'var(--cc-color-control-border-pressed)',
    );
    expect(pressed).toBeGreaterThan(hover);
    expect(declared('.option:active')?.getPropertyValue('transform')).toBe(
      'translateY(var(--cc-button-pressed-offset))',
    );
  });

  it('draws the focus ring of G1 around the whole row, wider in the 7:1 themes', () => {
    expect(declared('.option:has(.radio:focus-visible)')?.getPropertyValue('outline')).toBe(
      'var(--cc-focus-width) solid var(--cc-color-focus-ring)',
    );
    expect(
      declared('[data-contrast="more"] .option:has(.radio:focus-visible)')?.getPropertyValue(
        'outline-width',
      ),
    ).toBe('var(--cc-focus-width-contrast-more)');
  });
});

// The difficulty that publishing needs (UXP-2): no option of the group is wrong, so the group says it.
describe('RadioGroup with an error', () => {
  const difficulty = (errorId?: 'receta.publicar.error.dificultad') => (
    <AppIntlProvider>
      <RadioGroup
        legendId="receta.form.dificultad"
        helpId="accesibilidad.contraste.ayuda"
        errorId={errorId}
        options={[{ value: 'easy', labelId: 'receta.dificultad.facil' }]}
        value={undefined}
        onChange={vi.fn()}
      />
    </AppIntlProvider>
  );

  it('is described by it after its help, and says it in a region that was already there', () => {
    const { rerender, container } = render(difficulty());
    const region = container.querySelector('[role="alert"]');
    expect(region?.textContent).toBe('');

    rerender(difficulty('receta.publicar.error.dificultad'));

    expect(region?.textContent).toBe('Error: elige la dificultad para publicar la receta.');
    const described = screen.getByRole('group').getAttribute('aria-describedby')?.split(' ') ?? [];
    expect(described.map((id) => document.getElementById(id)?.textContent)).toEqual([
      expect.stringContaining('contraste') as string,
      'Error: elige la dificultad para publicar la receta.',
    ]);
  });
});
