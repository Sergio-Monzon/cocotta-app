import { useId, useLayoutEffect, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { allergenNameId, type Allergen } from '../../atoms/allergen-tag/allergen-tag';
import tagStyles from '../../atoms/allergen-tag/allergen-tag.module.css';
import { Icon } from '../../atoms/icon/icon';
import styles from './allergen-chips.module.css';

interface AllergenChipsProps {
  /** Each allergen that the recipe declares, with the names of the ingredients that have it.
   * Never the ones that only some brands make with it: that is no allergen of the recipe. */
  allergens: readonly {
    readonly allergen: Allergen;
    /** None, when its author added it. */
    readonly ingredients: readonly string[];
  }[];
}

/**
 * The allergens of a recipe on its page, one for each (D-ALLERGENCHIPS; G2 § 16, rc4): whoever looks for
 * one finds its word, and not a sentence to read whole. Pressing one tells which ingredients have it,
 * one at a time. No tag ever moves for it: it goes under all of them and, where they do not fit on the
 * screen, it stays at its bottom edge, in sight. For a screen reader it is right after its button. Each
 * looks as `AllergenTag`, whose rules it takes, inside a button as high as any control, with an arrow in
 * place of the icon, which goes once, beside the heading.
 */
export function AllergenChips({ allergens }: AllergenChipsProps) {
  const intl = useIntl();
  const id = useId();
  const [open, setOpen] = useState<Allergen>();
  const list = useRef<HTMLUListElement>(null);
  const told = useRef<HTMLParagraphElement>(null);
  // What is told covers what there is behind it at the bottom edge. The buttons know how high it is, so
  // that the browser never leaves the pressed one, or the one that the keyboard reaches, under it.
  useLayoutEffect(() => {
    const measure = () => {
      const height = told.current?.offsetHeight ?? 0;
      list.current?.style.setProperty('--told-height', `${String(height)}px`);
    };
    measure();
    told.current?.previousElementSibling?.scrollIntoView({ block: 'nearest' });
    // Turning the phone gives it more lines, or fewer.
    window.addEventListener('resize', measure);
    return () => {
      window.removeEventListener('resize', measure);
    };
  }, [open]);
  return (
    <div className={styles.chips}>
      <h2 id={`${id}-label`} className={styles.label}>
        <Icon name="alergeno" />
        <FormattedMessage id="alergenos.contiene.titulo" />
      </h2>
      {/* A list without marks is no list for VoiceOver unless it says so. */}
      <ul ref={list} role="list" aria-labelledby={`${id}-label`} className={styles.list}>
        {allergens.map(({ allergen, ingredients }) => (
          <li key={allergen} className={styles.item}>
            <button
              type="button"
              className={styles.chip}
              aria-expanded={allergen === open}
              aria-controls={allergen === open ? `${id}-told` : undefined}
              onClick={() => {
                setOpen(allergen === open ? undefined : allergen);
              }}
            >
              <span className={[tagStyles.tag, styles.tag].join(' ')}>
                <span
                  className={[tagStyles.band, tagStyles.allergen].join(' ')}
                  aria-hidden="true"
                />
                <span className={[tagStyles.text, styles.name].join(' ')}>
                  <FormattedMessage id={allergenNameId(allergen)} />
                </span>
                <span className={styles.mark}>
                  <Icon name="chevron-down" />
                </span>
              </span>
            </button>
            {allergen === open && (
              <p ref={told} id={`${id}-told`} className={styles.told}>
                {ingredients.length === 0 ? (
                  <FormattedMessage id="receta.alergenos.detalle.anadido" />
                ) : (
                  <FormattedMessage
                    id="receta.alergenos.detalle"
                    values={{
                      alergeno: intl.formatMessage({ id: allergenNameId(allergen) }),
                      ingredientes: intl.formatList(ingredients, { type: 'conjunction' }),
                      b: (chunks) => <strong>{chunks}</strong>,
                    }}
                  />
                )}
              </p>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
