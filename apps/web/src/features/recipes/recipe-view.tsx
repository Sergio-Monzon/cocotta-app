import type { RecipeResponse } from '@cocotta/contracts';
import { allergenReasons } from '@cocotta/domain';
import { useId } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { AllergenTag } from '../../shared/ui/atoms/allergen-tag/allergen-tag';
import { ButtonLink } from '../../shared/ui/atoms/button-link/button-link';
import { Button } from '../../shared/ui/atoms/button/button';
import { RecipePhoto } from '../../shared/ui/atoms/recipe-photo/recipe-photo';
import { AllergenChips } from '../../shared/ui/molecules/allergen-chips/allergen-chips';
import { Dialog } from '../../shared/ui/molecules/dialog/dialog';
import { Status } from '../../shared/ui/molecules/status/status';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { DoubtsSummary, IngredientNote } from './allergen-doubts';
import { IngredientLine } from './ingredient-line';
import { DifficultyFact, durationOf, Fact, Facts } from './recipe-facts';
import { editRecipeHref, FROM_RECIPE_STATE, RECIPES_PATH } from './recipe-routes';
import styles from './recipe-view.module.css';
import type { RecipeErrorId } from './recipes';

interface RecipeViewProps {
  recipe: RecipeResponse;
  /** The form just saved it, to say so. */
  justSaved: boolean;
  /** Whether the dialog that confirms the deletion is open (rc6). */
  confirming: boolean;
  /** The recipe is being deleted: a second press does nothing. */
  deleting: boolean;
  /** Why it could not be deleted, under the button. */
  errorId?: RecipeErrorId | undefined;
  onAskDelete: () => void;
  onKeep: () => void;
  onDelete: () => void;
}

/**
 * The page of a recipe of one's own (G2 § 16, rc4 and rc5), and the dialog that deletes it (rc6). What
 * it declares comes with its note: Cocotta checked nothing, and nothing declared does not mean that
 * there is nothing in it (LEG-3 and ACC-3).
 */
export function RecipeView({
  recipe,
  justSaved,
  confirming,
  deleting,
  errorId,
  onAskDelete,
  onKeep,
  onDelete,
}: RecipeViewProps) {
  const intl = useIntl();
  const id = useId();
  const { title, steps, servings, activeMinutes, totalMinutes, difficulty, allergens } = recipe;
  const unfinished = steps.length === 0;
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
    <div className={styles.screen}>
      <div className={styles.group}>
        <RecipePhoto
          src={recipe.photo?.large ?? null}
          alt={
            recipe.photoAlt === ''
              ? intl.formatMessage({ id: 'receta.foto.alt' }, { titulo: title })
              : recipe.photoAlt
          }
          size="detail"
        />
        <ScreenTitle>{title}</ScreenTitle>
        {/* Its live region is on the page before the message goes in, so that it is announced. */}
        <div className={justSaved ? undefined : styles.silent}>
          <Status tone="success">{justSaved && <FormattedMessage id="receta.guardada" />}</Status>
        </div>
        <Facts>
          <Fact icon="lock">
            <FormattedMessage id="receta.privada" />
          </Fact>
        </Facts>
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
        {unfinished && (
          <Status tone="info">
            <FormattedMessage id="receta.sin_pasos" />
          </Status>
        )}
        <div className={styles.allergens}>
          {declared ? (
            <AllergenChips allergens={reasons} />
          ) : (
            <AllergenTag kind="none" unpublished />
          )}
          <DoubtsSummary ingredients={recipe.ingredients} declared={declared} />
          <p className={styles.note}>
            <FormattedMessage
              id={declared ? 'receta.alergenos.nota' : 'receta.alergenos.ninguno.nota'}
            />
          </p>
        </div>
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
      {!unfinished && (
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
      <div className={styles.actions}>
        <ButtonLink
          href={editRecipeHref(recipe.id)}
          labelId={unfinished ? 'receta.completar' : 'receta.editar'}
          icon="pencil"
          variant={unfinished ? 'primary' : 'secondary'}
          size={unfinished ? 'detail' : 'min'}
          state={FROM_RECIPE_STATE}
        />
        <Button
          variant="neutral"
          labelId="receta.borrar"
          inactive={deleting}
          onClick={onAskDelete}
        />
        <Status tone={errorId === undefined ? 'info' : 'error'}>
          {errorId !== undefined && <FormattedMessage id={errorId} />}
          {deleting && <FormattedMessage id="receta.borrar.enviando" />}
        </Status>
      </div>
      <Dialog
        open={confirming}
        titleId="receta.borrar.titulo"
        titleValues={{ titulo: title }}
        cancelId="receta.borrar.conservar"
        onCancel={onKeep}
        confirmId="receta.borrar"
        confirmVariant="serious"
        onConfirm={onDelete}
        stacked
      >
        <FormattedMessage
          id="receta.borrar.texto"
          values={{ foto: recipe.photo === null ? 'no' : 'si' }}
        />
      </Dialog>
    </div>
  );
}

interface RecipeNoticeViewProps {
  /** Still arriving, not readable, or not a recipe of this account. */
  status: 'loading' | 'failed' | 'missing';
  onRetry: () => void;
}

/**
 * What takes the place of a recipe. One that never was and one of someone else say the same: that
 * theirs exists is nobody else's business (UXP-1).
 */
export function RecipeNoticeView({ status, onRetry }: RecipeNoticeViewProps) {
  if (status === 'missing') {
    return (
      <div className={[styles.screen, styles.group].join(' ')}>
        <ScreenTitle>
          <FormattedMessage id="receta.no_encontrada.titulo" />
        </ScreenTitle>
        <p className={styles.lead}>
          <FormattedMessage id="receta.no_encontrada.texto" />
        </p>
        <ButtonLink href={RECIPES_PATH} labelId="receta.no_encontrada.accion" size="detail" />
      </div>
    );
  }
  const failed = status === 'failed';
  return (
    <div className={[styles.screen, styles.group].join(' ')}>
      <Status tone={failed ? 'error' : 'info'}>
        <FormattedMessage id={failed ? 'receta.error' : 'receta.cargando'} />
      </Status>
      {failed && <Button variant="secondary" labelId="comun.reintentar" onClick={onRetry} />}
    </div>
  );
}
