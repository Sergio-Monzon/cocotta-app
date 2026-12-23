import type { RecipeResponse } from '@cocotta/contracts';
import { allergenReasons } from '@cocotta/domain';
import { useId, useLayoutEffect, useRef } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import type { MessageId } from '../../shared/i18n/message-ids';
import { AllergenTag } from '../../shared/ui/atoms/allergen-tag/allergen-tag';
import { ButtonLink } from '../../shared/ui/atoms/button-link/button-link';
import { Button } from '../../shared/ui/atoms/button/button';
import { Icon } from '../../shared/ui/atoms/icon/icon';
import { RecipePhoto } from '../../shared/ui/atoms/recipe-photo/recipe-photo';
import { AllergenChips } from '../../shared/ui/molecules/allergen-chips/allergen-chips';
import { Dialog } from '../../shared/ui/molecules/dialog/dialog';
import { Status } from '../../shared/ui/molecules/status/status';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { DoubtsSummary, IngredientNote } from './allergen-doubts';
import { IngredientLine } from './ingredient-line';
import { DifficultyFact, durationOf, Fact, Facts } from './recipe-facts';
import type { RecipeNotice } from './recipe-handover';
import { editRecipeHref, FROM_RECIPE_STATE, RECIPES_PATH, reviewHref } from './recipe-routes';
import styles from './recipe-view.module.css';

/** What the page can do with the recipe, besides opening its form: each asks first (rc6). */
export type RecipeAction = 'delete' | 'unpublish';

/** What is said under the buttons. */
export interface RecipeOutcomeText {
  readonly tone: 'error' | 'success';
  readonly textId: MessageId;
}

interface RecipeViewProps {
  recipe: RecipeResponse;
  /** What was just done with it, to say so once, under the title. */
  notice?: RecipeNotice | 'unpublished' | undefined;
  /** What the open dialog asks about. */
  confirming?: RecipeAction | undefined;
  /** What is being done: the buttons do nothing meanwhile. */
  working?: RecipeAction | undefined;
  /** How the last one that a button did ended, when the page stays as it was. */
  outcome?: RecipeOutcomeText | undefined;
  onAsk: (action: RecipeAction) => void;
  /** The dialog closes, and nothing changes. */
  onKeep: () => void;
  onDelete: () => void;
  onUnpublish: () => void;
  onCopyLink: () => void;
}

const NOTICES = {
  saved: 'receta.guardada',
  published: 'receta.publicada',
  unpublished: 'receta.despublicada',
} as const satisfies Record<string, MessageId>;

/**
 * The page of a recipe of one's own (G2 § 16, rc4 and rc5), and the dialogs that delete it (rc6) and
 * make it private again. Who sees it goes first, with the buttons for it at the end (D-PUBLISHFLOW). What
 * it declares comes with its note: Cocotta checked nothing, and nothing declared does not mean that
 * there is nothing in it (LEG-3 and ACC-3).
 */
export function RecipeView({
  recipe,
  notice,
  confirming,
  working,
  outcome,
  onAsk,
  onKeep,
  onDelete,
  onUnpublish,
  onCopyLink,
}: RecipeViewProps) {
  const intl = useIntl();
  const id = useId();
  const { title, steps, servings, activeMinutes, totalMinutes, difficulty, allergens } = recipe;
  const { published } = recipe;
  const publica = published ? 'si' : 'no';
  const busy = working !== undefined;
  const screen = useRef<HTMLDivElement>(null);
  // The button that made it private goes away, and what it did is said under the title.
  useLayoutEffect(() => {
    if (notice === 'unpublished') screen.current?.querySelector('h1')?.focus();
  }, [notice]);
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
    <div ref={screen} className={styles.screen}>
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
        <div className={notice === undefined ? styles.silent : undefined}>
          <Status tone="success">
            {notice !== undefined && <FormattedMessage id={NOTICES[notice]} />}
          </Status>
        </div>
        <div className={styles.visibility}>
          <Icon name={published ? 'globe' : 'lock'} />
          <div>
            <p className={styles.who}>
              <FormattedMessage id="receta.visibilidad" values={{ publica }} />
            </p>
            <p className={styles.note}>
              <FormattedMessage id="receta.visibilidad.ayuda" values={{ publica }} />
            </p>
          </div>
        </div>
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
        {published && (
          <Button
            variant="secondary"
            labelId="receta.copiar"
            inactive={busy}
            onClick={onCopyLink}
          />
        )}
        {!published && !unfinished && (
          <ButtonLink
            href={reviewHref(recipe.id)}
            labelId="receta.revisar"
            size="detail"
            state={FROM_RECIPE_STATE}
          />
        )}
        <ButtonLink
          href={editRecipeHref(recipe.id)}
          labelId={unfinished ? 'receta.completar' : 'receta.editar'}
          icon="pencil"
          variant={unfinished ? 'primary' : 'secondary'}
          size={unfinished ? 'detail' : 'min'}
          state={FROM_RECIPE_STATE}
        />
        {published && (
          <Button
            variant="secondary"
            labelId="receta.despublicar"
            inactive={busy}
            onClick={() => {
              onAsk('unpublish');
            }}
          />
        )}
        <Button
          variant="neutral"
          labelId="receta.borrar"
          inactive={busy}
          onClick={() => {
            onAsk('delete');
          }}
        />
        <Status tone={busy ? 'info' : (outcome?.tone ?? 'info')}>
          {busy ? (
            <FormattedMessage
              id={working === 'delete' ? 'receta.borrar.enviando' : 'receta.despublicar.enviando'}
            />
          ) : (
            outcome !== undefined && <FormattedMessage id={outcome.textId} />
          )}
        </Status>
      </div>
      <Dialog
        open={confirming === 'unpublish'}
        titleId="receta.despublicar.titulo"
        cancelId="comun.cancelar"
        onCancel={onKeep}
        confirmId="receta.despublicar"
        onConfirm={onUnpublish}
        stacked
      >
        <FormattedMessage id="receta.despublicar.texto" />
      </Dialog>
      <Dialog
        open={confirming === 'delete'}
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
