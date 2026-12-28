import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import { CodedError } from '../../../../../src/shared/errors/coded-error';
import { CODES } from '../../../../../src/shared/errors/codes';
import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import {
  AllergenTag,
  type Allergen,
  type AllergenTagProps,
} from '../../../../../src/shared/ui/atoms/allergen-tag/allergen-tag';
import styles from '../../../../../src/shared/ui/atoms/allergen-tag/allergen-tag.module.css';
import { Icon, type IconName } from '../../../../../src/shared/ui/atoms/icon/icon';
import { moduleCss, rulesOf } from '../../page-styles';

/**
 * The 14 substances of Reg. (EU) 1169/2011, annex II, in its order, each with its name in the
 * catalog of G2: the forms of the annex in Spanish, in lower case, as the board writes them inside
 * «Contiene: …» (D-ALLERGENKEYS, pending review by Legal).
 */
const ANNEX_II: readonly (readonly [Allergen, string])[] = [
  ['gluten', 'gluten'],
  ['crustaceans', 'crustáceos'],
  ['eggs', 'huevo'],
  ['fish', 'pescado'],
  ['peanuts', 'cacahuetes'],
  ['soybeans', 'soja'],
  ['milk', 'leche'],
  ['nuts', 'frutos de cáscara'],
  ['celery', 'apio'],
  ['mustard', 'mostaza'],
  ['sesame', 'sésamo'],
  ['sulphites', 'sulfitos'],
  ['lupin', 'altramuces'],
  ['molluscs', 'moluscos'],
];

const NONE = 'Sin alérgenos declarados por quien publicó la receta';

function renderTag(tag: ReactElement) {
  const { container } = render(<AppIntlProvider>{tag}</AppIntlProvider>);
  const element = container.firstElementChild;
  if (!(element instanceof HTMLElement)) throw new Error('The tag was not drawn');
  return element;
}

/** The drawing of an icon, to compare it with the one in a tag. */
function drawingOf(name: IconName): string | undefined {
  const { container } = render(<AppIntlProvider>{<Icon name={name} />}</AppIntlProvider>);
  return container.firstElementChild?.outerHTML;
}

/** The parts of a tag: its band, its icon and its text, in that order. */
function partsOf(tag: HTMLElement) {
  const [band, icon, text] = [...tag.children];
  return { band, icon, text };
}

/** The rules of the module, as jsdom parses them, each with its media query. */
const rules = () => rulesOf(moduleCss('atoms/allergen-tag/allergen-tag.module.css'));

function declared(selector: string) {
  return rules().find((rule) => rule.selector === selector && rule.media === undefined)?.style;
}

/** A value with its spaces and line breaks collapsed. */
const oneLine = (value = '') => value.replaceAll(/\s+/g, ' ').trim();

/** Props that only an untyped caller can send. */
const untyped = (props: Record<string, unknown>) => props as unknown as AllergenTagProps;

// G1 § 3.4, G2 § 0.2 and § 10 (PR-23), the board's `.alg` and `.band` and 23a-23d, and the PO's
// decisions of 18/11/2026 (D-ALLERGENKEYS, D-SPICE and D-SMALLMEASURES).
describe('AllergenTag', () => {
  describe('with what the recipe contains', () => {
    it('says «Contiene:» and the allergen, as 23a', () => {
      const tag = renderTag(<AllergenTag kind="contains" allergens={['eggs']} />);

      expect(tag.textContent).toBe('Contiene: huevo');
    });

    // D-ALLERGENKEYS: the list is joined with `Intl.ListFormat`, as a conjunction.
    it('joins several allergens as Intl.ListFormat does, in the order that the page gives', () => {
      const tag = renderTag(<AllergenTag kind="contains" allergens={['gluten', 'eggs', 'milk']} />);
      const joined = new Intl.ListFormat('es-ES', { type: 'conjunction' }).format([
        'gluten',
        'huevo',
        'leche',
      ]);

      expect(tag.textContent).toBe(`Contiene: ${joined}`);
      expect(tag.textContent).toBe('Contiene: gluten, huevo y leche');
    });

    // D-CARDALLERGENS: in a list of recipes, the same words with nothing around them.
    it('says the same without its box nor its band when it is plain', () => {
      const allergens = ['gluten', 'milk'] as const;
      const plain = renderTag(<AllergenTag plain kind="contains" allergens={allergens} more />);

      expect(plain.textContent).toBe(
        renderTag(<AllergenTag kind="contains" allergens={allergens} more />).textContent,
      );
      expect(plain.children).toHaveLength(2);
      expect(plain.firstElementChild?.outerHTML).toBe(drawingOf('alergeno'));
    });

    it('names each of the 14 allergens of annex II with its text from the catalog', () => {
      for (const [allergen, name] of ANNEX_II) {
        const tag = renderTag(<AllergenTag kind="contains" allergens={[allergen]} />);

        expect(tag.textContent, allergen).toBe(`Contiene: ${name}`);
      }
      expect(ANNEX_II).toHaveLength(14);
    });

    it('shows the own allergen icon of G1 and its band of rings', () => {
      const { band, icon } = partsOf(
        renderTag(<AllergenTag kind="contains" allergens={['soybeans']} />),
      );

      expect(icon?.outerHTML).toBe(drawingOf('alergeno'));
      expect(band?.classList.contains(styles.allergen ?? '')).toBe(true);
    });

    it('fails with a coded error when it is given no allergen, instead of «Contiene:» alone', () => {
      const empty = untyped({ kind: 'contains', allergens: [] });

      expect(() => renderTag(<AllergenTag {...empty} />)).toThrow(CodedError);
      expect(() => renderTag(<AllergenTag {...empty} />)).toThrow(
        CODES.ALLERGEN_TAG_WITHOUT_ALLERGENS,
      );
    });

    it('fails with a coded error for an allergen that annex II does not list', () => {
      const unknown = untyped({ kind: 'contains', allergens: ['eggs', 'tomato'] });

      expect(() => renderTag(<AllergenTag {...unknown} />)).toThrow(CodedError);
      expect(() => renderTag(<AllergenTag {...unknown} />)).toThrow(CODES.ALLERGEN_UNKNOWN);
    });

    // From the review of M1 tramo 9: the guards that no test reached yet.
    it('fails with a coded error when it is given no list of allergens at all', () => {
      const missing = untyped({ kind: 'contains' });

      expect(() => renderTag(<AllergenTag {...missing} />)).toThrow(CodedError);
      expect(() => renderTag(<AllergenTag {...missing} />)).toThrow(
        CODES.ALLERGEN_TAG_WITHOUT_ALLERGENS,
      );
    });

    // `['gluten']` is not text, but it is read as the key `gluten`: only the guard on the type of
    // each allergen refuses it.
    it('fails with a coded error for an allergen that is not text, even if it reads as one', () => {
      const notText = untyped({ kind: 'contains', allergens: ['eggs', ['gluten']] });

      expect(() => renderTag(<AllergenTag {...notText} />)).toThrow(CodedError);
      expect(() => renderTag(<AllergenTag {...notText} />)).toThrow(CODES.ALLERGEN_UNKNOWN);
    });
  });

  // G2 § 10 and 23d: the same neutral form, never a green check.
  describe('with no allergens declared', () => {
    it('says so, with the same icon and band as an allergen, and no check', () => {
      const tag = renderTag(<AllergenTag kind="none" />);
      const { band, icon } = partsOf(tag);

      expect(tag.textContent).toBe(NONE);
      expect(icon?.outerHTML).toBe(drawingOf('alergeno'));
      expect(band?.classList.contains(styles.allergen ?? '')).toBe(true);
      expect(tag.querySelector('.lucide-check, .lucide-circle-check')).toBeNull();
      expect(tag.className).toBe(
        renderTag(<AllergenTag kind="contains" allergens={['milk']} />).className,
      );
    });
  });

  // D-SPICE: its own icons, `calor-1` to `calor-3`, `picante.nivel` and the board's spice bands.
  describe('with the spice of the recipe', () => {
    it.each([
      [1, 'Picante: bajo', 'calor-1', 'spice1'],
      [2, 'Picante: medio', 'calor-2', 'spice2'],
      [3, 'Picante: alto', 'calor-3', 'spice3'],
    ] as const)(
      'says level %i as «%s», with %s and its own band',
      (level, text, iconName, band) => {
        const tag = renderTag(<AllergenTag kind="spice" level={level} />);
        const parts = partsOf(tag);

        expect(tag.textContent).toBe(text);
        expect(parts.icon?.outerHTML).toBe(drawingOf(iconName));
        expect(parts.band?.classList.contains(styles[band] ?? '')).toBe(true);
      },
    );

    it('fails with a coded error for a level that is not one of the three', () => {
      const unknown = untyped({ kind: 'spice', level: 4 });

      expect(() => renderTag(<AllergenTag {...unknown} />)).toThrow(CodedError);
      expect(() => renderTag(<AllergenTag {...unknown} />)).toThrow(CODES.SPICE_LEVEL_UNKNOWN);
    });

    // From the review of M1 tramo 9: `'1'` is not a number, but it is read as the key `1`: only
    // the guard on the type of the level refuses it.
    it('fails with a coded error for a level that is not a number, even if it reads as one', () => {
      const notANumber = untyped({ kind: 'spice', level: '1' });

      expect(() => renderTag(<AllergenTag {...notANumber} />)).toThrow(CodedError);
      expect(() => renderTag(<AllergenTag {...notANumber} />)).toThrow(CODES.SPICE_LEVEL_UNKNOWN);
    });
  });

  it('fails with a coded error for a kind that it does not know', () => {
    const unknown = untyped({ kind: 'verified' });

    expect(() => renderTag(<AllergenTag {...unknown} />)).toThrow(CodedError);
    expect(() => renderTag(<AllergenTag {...unknown} />)).toThrow(CODES.ALLERGEN_TAG_KIND_UNKNOWN);
  });

  // G2 § 0.2 and § 10: the text and the icon say what it is; the band only reinforces it.
  it('says what it is with its text alone: the band and the icon are hidden', () => {
    const tag = renderTag(<AllergenTag kind="contains" allergens={['sesame']} />);
    const { band, icon, text } = partsOf(tag);

    expect(band?.getAttribute('aria-hidden')).toBe('true');
    expect(band?.textContent).toBe('');
    expect(icon?.getAttribute('aria-hidden')).toBe('true');
    expect(text?.textContent).toBe('Contiene: sésamo');
  });

  // G2 § 10 and the board's `.alg`, with the tokens of D-SMALLMEASURES: the gap of 7 is
  // `space.stack-sm` and the end padding of 10 is `space.stack-md`.
  it('draws the tag with the tokens of G1', () => {
    const tag = declared('.tag');

    expect(tag?.getPropertyValue('min-height')).toBe('var(--cc-allergen-tag-min-height)');
    expect(tag?.getPropertyValue('gap')).toBe('var(--cc-space-stack-sm)');
    expect(tag?.getPropertyValue('padding-inline-end')).toBe('var(--cc-space-stack-md)');
    expect(tag?.getPropertyValue('border')).toBe(
      'var(--cc-border-width-control) solid var(--cc-color-allergen-border)',
    );
    expect(tag?.getPropertyValue('border-radius')).toBe('var(--cc-radius-badge)');
    expect(tag?.getPropertyValue('background')).toBe('var(--cc-color-allergen-bg)');
    expect(tag?.getPropertyValue('color')).toBe('var(--cc-color-allergen-fg)');
    expect(tag?.getPropertyValue('font-size')).toBe('var(--cc-typography-label-font-size)');
    expect(tag?.getPropertyValue('font-weight')).toBe('var(--cc-typography-label-font-weight)');
    // The board's 6 px above and below the text: `space.stack-xs`.
    expect(declared('.text')?.getPropertyValue('padding-block')).toBe('var(--cc-space-stack-xs)');
  });

  // G2 § 0.4 (E05, note 1) and D-SMALLMEASURES: a band of 14 px with a hairline at its end, and its
  // pattern, an asset drawn in `allergen.border`, as the board draws it.
  it('draws the band at its width, with a hairline and a pattern in allergen.border', () => {
    const band = declared('.band');

    expect(band?.getPropertyValue('width')).toBe('var(--cc-allergen-tag-pattern-width)');
    expect(band?.getPropertyValue('border-inline-end')).toBe(
      'var(--cc-border-width-hairline) solid var(--cc-color-allergen-border)',
    );
    const patterns = ['.allergen', '.spice1', '.spice2', '.spice3'].map((selector) =>
      oneLine(declared(selector)?.getPropertyValue('background-image')),
    );
    for (const pattern of patterns) expect(pattern).toContain('var(--cc-color-allergen-border)');
    expect(new Set(patterns).size).toBe(4);
  });

  // h4 of M4: in the card of a public recipe there is less room, and there may be more to know.
  it.each([
    [{ kind: 'contains', allergens: ['milk'], more: true }, 'Contiene: leche. Puede haber más'],
    [{ kind: 'unknown' }, 'No sabemos si lleva alérgenos'],
  ] satisfies [AllergenTagProps, string][])('says it in a card: %j', (props, text) => {
    expect(renderTag(<AllergenTag {...props} />).textContent).toBe(text);
  });
});
