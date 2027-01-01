import type { RecipeResponse } from '@cocotta/contracts';
import { allergenReasons } from '@cocotta/domain';
import { useId, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { ButtonLink } from '../../shared/ui/atoms/button-link/button-link';
import { RecipePhoto } from '../../shared/ui/atoms/recipe-photo/recipe-photo';
import { AllergenChips } from '../../shared/ui/molecules/allergen-chips/allergen-chips';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { COOK_FROM_RECIPE_STATE, cookHref } from '../cooking/cook-routes';
import { DoubtsSummary, IngredientNote } from './allergen-doubts';
import { IngredientLine } from './ingredient-line';
import { DifficultyFact, durationOf, Fact, Facts } from './recipe-facts';
import styles from './recipe-view.module.css';

interface RecipeReadingProps {
  recipe: Omit<RecipeResponse, 'published'>;
  /** What goes under the title: who sees it, for its author, or who published it, for anyone. */
  children: ReactNode;
  /** The tag of a recipe that declares nothing, which says who did not declare it. */
  nothingDeclared: ReactNode;
  /** What says that it lacks the steps, which only its author can find. */
  unfinished?: ReactNode;
  /** What else can be done with it, after «Cocinar ahora», once its allergens have been read (f1 of M5). */
  actions?: ReactNode;
  /** Marking it as cooked, once it has been read (f2 of M5). */
  mark?: ReactNode;
}

/**
 * What there is to read in a recipe (G2 § 16, rc4 and rc5; r1 and r3 of M4), the same for its author and
 * for anyone else. What it declares comes with its note: Cocotta checked nothing, and nothing declared
 * does not mean that there is nothing in it (LEG-3 and ACC-3).
 */
export function RecipeReading({
  recipe,
  children,
  nothingDeclared,
  unfinished,
  actions,
  mark,
}: RecipeReadingProps) {
  const intl = useIntl();
  const id = useId();
  const { title, steps, servings, activeMinutes, totalMinutes, difficulty, allergens } = recipe;
  const declared = allergens.status === 'declared';
  // The ones that the author says of an ingredient, with the ones that the list knows (D-INGALLERGENS).
  const reasons = allergenReasons(
    recipe.ingredients.map(({ name, contains, addedAllergens }) => ({
      name,
      contains: [...contains, ...addedAllergens],
    })),
  );
  const hasFacts = [servings, activeMinutes, totalMinutes, difficulty].some(
    (fact) => fact !== null,
  );
  return (
    <>
      <div className={styles.group}>
        <RecipePhoto
          src={recipe.photo?.large ?? null}
          recipeId={recipe.id}
          alt={
            recipe.photoAlt === ''
              ? intl.formatMessage({ id: 'receta.foto.alt' }, { titulo: title })
              : recipe.photoAlt
          }
          size="detail"
        />
        <ScreenTitle>{title}</ScreenTitle>
        {children}
        {hasFacts && (
          <Facts strong>
            {difficulty !== null && <DifficultyFact level={difficulty} />}
            {totalMinutes !== null && (
              <Fact icon="tiempo">
                <FormattedMessage
                  id="receta.tiempo.total"
                  values={{ duracion: durationOf(intl, totalMinutes) }}
                />
              </Fact>
            )}
            {/* The same time twice would only make one wonder what tells them apart. */}
            {activeMinutes !== null && activeMinutes !== totalMinutes && (
              <Fact icon="tiempo">
                <FormattedMessage
                  id="receta.tiempo.activo"
                  values={{ duracion: durationOf(intl, activeMinutes) }}
                />
              </Fact>
            )}
            {servings !== null && (
              <Fact icon="raciones">
                <FormattedMessage id="receta.raciones" values={{ n: servings }} />
              </Fact>
            )}
          </Facts>
        )}
        {unfinished}
        <div className={styles.allergens}>
          {declared ? <AllergenChips allergens={reasons} /> : nothingDeclared}
          <DoubtsSummary ingredients={recipe.ingredients} declared={declared} />
          <p className={styles.note}>
            <FormattedMessage
              id={declared ? 'receta.alergenos.nota' : 'receta.alergenos.ninguno.nota'}
            />
          </p>
        </div>
        {steps.length > 0 && (
          <ButtonLink
            href={cookHref(recipe.id)}
            labelId="receta.cocinar"
            size="detail"
            state={COOK_FROM_RECIPE_STATE}
          />
        )}
        {actions}
      </div>
      <hr className={styles.rule} />
      <section className={styles.section}>
        <h2 id={`${id}-ingredients`} className={styles.heading}>
          <FormattedMessage id="receta.ingredientes" />
        </h2>
        {/* A list without marks is no list for VoiceOver unless it says so. */}
        <ul role="list" aria-labelledby={`${id}-ingredients`} className={styles.list}>
          {recipe.ingredients.map((line, position) => (
            <li key={position} className={styles.ingredient}>
              <span>
                <IngredientLine name={line.name} quantity={line.quantity} unit={line.unit} />
              </span>
              {line.note !== '' && <span className={styles.note}>{line.note}</span>}
              <IngredientNote linked={line.linked} mayContain={line.mayContain} />
            </li>
          ))}
        </ul>
      </section>
      {steps.length > 0 && (
        <section className={styles.section}>
          <h2 id={`${id}-steps`} className={styles.heading}>
            <FormattedMessage id="receta.pasos" />
          </h2>
          <ol role="list" aria-labelledby={`${id}-steps`} className={styles.list}>
            {steps.map((step, position) => (
              <li key={position} className={styles.step}>
                <span className={styles.number}>{position + 1}</span>
                <span className={styles.text}>{step}</span>
              </li>
            ))}
          </ol>
        </section>
      )}
      {mark}
    </>
  );
}
