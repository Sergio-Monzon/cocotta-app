import type { ReactNode } from 'react';
import { useIntl, type IntlShape } from 'react-intl';

import { CodedError } from '../../../errors/coded-error';
import { CODES } from '../../../errors/codes';
import type { MessageId } from '../../../i18n/message-ids';
import { Icon, type IconName } from '../icon/icon';
import styles from './allergen-tag.module.css';

/**
 * The 14 substances of Reg. (EU) 1169/2011, annex II, in its order, by their English names, each
 * with its name in the catalog of G2 (D-ALLERGENKEYS): the forms of the annex in Spanish, in lower
 * case, as the board writes them inside «Contiene: …», pending review by Legal.
 */
const ALLERGENS = {
  gluten: 'alergeno.gluten',
  crustaceans: 'alergeno.crustaceos',
  eggs: 'alergeno.huevo',
  fish: 'alergeno.pescado',
  peanuts: 'alergeno.cacahuetes',
  soybeans: 'alergeno.soja',
  milk: 'alergeno.leche',
  nuts: 'alergeno.frutos_de_cascara',
  celery: 'alergeno.apio',
  mustard: 'alergeno.mostaza',
  sesame: 'alergeno.sesamo',
  sulphites: 'alergeno.sulfitos',
  lupin: 'alergeno.altramuces',
  molluscs: 'alergeno.moluscos',
} as const satisfies Record<string, MessageId>;

export type Allergen = keyof typeof ALLERGENS;

/** The id in the catalog of the name of an allergen, for a screen that names one outside the tag. */
export function allergenNameId(allergen: Allergen): MessageId {
  return ALLERGENS[allergen];
}

/** The three levels of spice, each with its own icon of G1 and its band of the board (D-SPICE). */
const SPICE_LEVELS = {
  1: { icon: 'calor-1', band: styles.spice1 },
  2: { icon: 'calor-2', band: styles.spice2 },
  3: { icon: 'calor-3', band: styles.spice3 },
} as const satisfies Record<number, { icon: IconName; band: string | undefined }>;

export type SpiceLevel = keyof typeof SPICE_LEVELS;

/** What the tag says, as G2 § 10 draws it. */
export type AllergenTagProps = {
  /** Only its icon and its text, without its box nor its band: for a list, where several are together. */
  plain?: boolean;
} & (
  | {
      /** «Contiene: {lista}», with the allergens that the recipe declares, as 23a. */
      kind: 'contains';
      /** At least one, in the order that the page gives. */
      allergens: readonly Allergen[];
      /** «… Puede haber más», in the card of a recipe with an ingredient that Cocotta does not know. */
      more?: boolean;
    }
  | {
      /** «Sin alérgenos declarados por quien publicó la receta», as 23d, in the same neutral form. */
      kind: 'none';
      /** Nobody published it: «Sin alérgenos declarados», as in a recipe of one's own (rc5 of § 16). */
      unpublished?: boolean;
    }
  | {
      /** «No sabemos si lleva alérgenos», when nothing is declared and some ingredient is unknown. */
      kind: 'unknown';
    }
  | {
      /** «Picante: {n}», the spice of the recipe (D-SPICE). */
      kind: 'spice';
      level: SpiceLevel;
    }
);

/** The icon, the band and the text that a tag draws. */
interface Drawing {
  icon: IconName;
  band: string | undefined;
  text: ReactNode;
}

/**
 * What each kind draws. Each one reads its props as loosely as an untyped caller can send them,
 * such as a control of Storybook or data, and throws its coded error for what it does not know.
 */
const KINDS = {
  contains(
    intl: IntlShape,
    { allergens, more }: { allergens?: readonly unknown[]; more?: unknown },
  ): Drawing {
    if (allergens === undefined || allergens.length === 0) {
      throw new CodedError(CODES.ALLERGEN_TAG_WITHOUT_ALLERGENS);
    }
    const names = allergens.map((allergen) => {
      if (typeof allergen !== 'string' || !Object.hasOwn(ALLERGENS, allergen)) {
        throw new CodedError(CODES.ALLERGEN_UNKNOWN);
      }
      return intl.formatMessage({ id: ALLERGENS[allergen as Allergen] });
    });
    // D-ALLERGENKEYS: the names joined by `Intl.ListFormat`, as a conjunction.
    const lista = intl.formatList(names, { type: 'conjunction' });
    return {
      icon: 'alergeno',
      band: styles.allergen,
      text: intl.formatMessage(
        { id: more === true ? 'alergenos.contiene.mas' : 'alergenos.contiene' },
        { lista, mas: (words: ReactNode) => <span className={styles.more}>{words}</span> },
      ),
    };
  },
  none(intl: IntlShape, { unpublished }: { unpublished?: unknown }): Drawing {
    return {
      icon: 'alergeno',
      band: styles.allergen,
      text: intl.formatMessage({
        id: unpublished === true ? 'receta.alergenos.ninguno' : 'alergenos.ninguno',
      }),
    };
  },
  unknown(intl: IntlShape): Drawing {
    return {
      icon: 'alergeno',
      band: styles.allergen,
      text: intl.formatMessage({ id: 'alergenos.sin_saber' }),
    };
  },
  spice(intl: IntlShape, { level }: { level?: unknown }): Drawing {
    if (typeof level !== 'number' || !Object.hasOwn(SPICE_LEVELS, level)) {
      throw new CodedError(CODES.SPICE_LEVEL_UNKNOWN);
    }
    const { icon, band } = SPICE_LEVELS[level as SpiceLevel];
    return { icon, band, text: intl.formatMessage({ id: 'picante.nivel' }, { n: level }) };
  },
};

/**
 * The allergen tag of G2 (G1 § 3.4, G2 § 0.2 and § 10; the board's `.alg` and `.band`, 23a-23d):
 * neutral, with the own allergen icon of G1, its text and a band of pattern, also for «Sin
 * alérgenos…», never with a green check. The spice of a recipe takes the same tag, with its own
 * icons and bands (D-SPICE). The text and the icon say what it is, and the band only reinforces
 * it: the band and the icon are hidden from assistive technology, so only the text is read. A
 * kind, an allergen or a level that it does not know, or «Contiene» with no allergen, which can only
 * arrive untyped, throws a coded error.
 */
export function AllergenTag(props: AllergenTagProps) {
  const intl = useIntl();
  if (!Object.hasOwn(KINDS, props.kind)) throw new CodedError(CODES.ALLERGEN_TAG_KIND_UNKNOWN);
  // As loosely as an untyped caller can send them, so that each kind checks what it reads.
  const loose: {
    kind: string;
    allergens?: readonly unknown[];
    level?: unknown;
    unpublished?: unknown;
    more?: unknown;
  } = props;
  const { icon, band, text } = KINDS[props.kind](intl, loose);
  if (props.plain === true) {
    return (
      <span className={styles.plain}>
        <Icon name={icon} />
        <span>{text}</span>
      </span>
    );
  }
  return (
    <span className={styles.tag}>
      <span className={[styles.band, band].join(' ')} aria-hidden="true" />
      <Icon name={icon} />
      <span className={styles.text}>{text}</span>
    </span>
  );
}
