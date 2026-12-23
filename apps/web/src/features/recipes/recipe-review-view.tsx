import { allergenReasons } from '@cocotta/domain';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import type { MessageId } from '../../shared/i18n/message-ids';
import { allergenNameId, AllergenTag } from '../../shared/ui/atoms/allergen-tag/allergen-tag';
import { Button } from '../../shared/ui/atoms/button/button';
import { Checkbox } from '../../shared/ui/atoms/checkbox/checkbox';
import { LinkButton } from '../../shared/ui/atoms/link-button/link-button';
import { Status } from '../../shared/ui/molecules/status/status';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import { DoubtsSummary } from './allergen-doubts';
import { IngredientAllergensSheet } from './ingredient-allergens-sheet';
import type { DraftIngredient, Purpose } from './recipe-draft';
import styles from './recipe-review-view.module.css';
import { AllergensAnnouncement, ToldAllergens } from './told-allergens';
import type { WaitValues } from './wait-values';

interface RecipeReviewViewProps {
  ingredients: readonly DraftIngredient[];
  /** Whether anyone sees the recipe already, so that saving it shows them the changes. */
  isPublic: boolean;
  /** The alias of the author, once it is known. */
  alias: string | undefined;
  /** Whether the author says that they reviewed it (D-ALLERGENCHECK). Never by default. */
  reviewed: boolean;
  onReviewed: (reviewed: boolean) => void;
  /** How many times they went on without saying it: each one moves the focus there. */
  unticked: number;
  /** Opens the form at the ingredients. */
  onIngredients: () => void;
  /** The author said the allergens of one that the list does not know. */
  onTell: (ingredient: DraftIngredient) => void;
  /** What is being done now: nothing on the page does anything meanwhile. */
  working: Purpose | undefined;
  failureId: MessageId | undefined;
  waitValues: WaitValues | undefined;
  /** What the button that saves it says, when there is something to save. */
  saveId: 'receta.form.guardar' | 'receta.form.guardar.privada' | undefined;
  onSave: () => void;
  onPublish: () => void;
}

/** The sheet of the allergens of an ingredient, once it has opened. */
interface SheetState {
  readonly open: boolean;
  /** Another one each time that it opens, so that it starts from what is said now. */
  readonly key: number;
  readonly ingredient: DraftIngredient;
}

/**
 * «Revisar la receta» (D-PUBLISHFLOW): what anyone will see that the author has to look at, and the box
 * that says that they did. It is the last screen before a recipe is public, and before the ingredients
 * of a public one change.
 */
export function RecipeReviewView({
  ingredients,
  isPublic,
  alias,
  reviewed,
  onReviewed,
  unticked,
  onIngredients,
  onTell,
  working,
  failureId,
  waitValues,
  saveId,
  onSave,
  onPublish,
}: RecipeReviewViewProps) {
  const intl = useIntl();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const [sheet, setSheet] = useState<SheetState>();
  /** The last ingredient whose allergens changed, for who does not see its row. */
  const [changedKey, setChangedKey] = useState<string>();
  useLayoutEffect(() => {
    if (unticked > 0) box.current?.querySelector('button')?.focus();
  }, [unticked]);

  const busy = working !== undefined;
  const unknown = ingredients.filter(({ linked }) => !linked);
  const reasons = allergenReasons(
    ingredients.map(({ name, contains, addedAllergens }) => ({
      name,
      contains: [...contains, ...addedAllergens],
    })),
  );
  const missing = unticked > 0;
  return (
    <>
      <FormPage
        titleId="receta.revisar.titulo"
        lead={
          isPublic ? (
            <FormattedMessage id="receta.form.guardar.nota" />
          ) : alias === undefined ? (
            <FormattedMessage id="receta.revisar.quien.sin_alias" />
          ) : (
            <FormattedMessage
              id="receta.revisar.quien"
              values={{ alias, b: (chunks) => <strong>{chunks}</strong> }}
            />
          )
        }
      >
        <section className={styles.section}>
          <div className={styles.head}>
            <h2 className={styles.heading}>
              <FormattedMessage id="receta.ingredientes" />
            </h2>
            <LinkButton
              labelId="receta.revisar.ingredientes"
              nameId="receta.revisar.ingredientes"
              onClick={() => {
                if (!busy) onIngredients();
              }}
            />
          </div>
          <p className={styles.text}>
            {intl.formatList(
              // The note counts too: «pan (sin gluten)» is another thing to review.
              ingredients.map(({ name, note }) =>
                note === ''
                  ? name
                  : intl.formatMessage(
                      { id: 'receta.revisar.ingrediente' },
                      { ingrediente: name, nota: note },
                    ),
              ),
              { type: 'unit', style: 'short' },
            )}
          </p>
        </section>
        {unknown.length > 0 && (
          <section className={styles.section}>
            <h2 id={`${id}-unknown`} className={styles.heading}>
              <FormattedMessage id="receta.revisar.desconocidos" />
            </h2>
            {/* A list without marks is no list for VoiceOver unless it says so. */}
            <ul role="list" aria-labelledby={`${id}-unknown`} className={styles.list}>
              {unknown.map((ingredient) => (
                <li key={ingredient.key}>
                  <p className={styles.name}>{ingredient.name}</p>
                  <ToldAllergens
                    ingredient={ingredient}
                    unsaid
                    onTell={(one) => {
                      if (busy) return;
                      setSheet((now) => ({
                        open: true,
                        key: (now?.key ?? 0) + 1,
                        ingredient: one,
                      }));
                    }}
                  />
                </li>
              ))}
            </ul>
          </section>
        )}
        <section className={styles.section}>
          <h2 id={`${id}-allergens`} className={styles.heading}>
            <FormattedMessage id="receta.revisar.alergenos" />
          </h2>
          {reasons.length > 0 ? (
            <ul role="list" aria-labelledby={`${id}-allergens`} className={styles.list}>
              {reasons.map((reason) => (
                <li key={reason.allergen}>
                  <p className={[styles.name, styles.allergen].join(' ')}>
                    <FormattedMessage id={allergenNameId(reason.allergen)} />
                  </p>
                  <p className={styles.note}>
                    <FormattedMessage
                      id="receta.revisar.alergenos.motivo"
                      values={{
                        ingredientes: intl.formatList(reason.ingredients, { type: 'conjunction' }),
                      }}
                    />
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <>
              <div>
                <AllergenTag kind="none" unpublished />
              </div>
              <p className={styles.note}>
                <FormattedMessage id="receta.alergenos.ninguno.nota" />
              </p>
            </>
          )}
          <DoubtsSummary ingredients={ingredients} declared={reasons.length > 0} />
          <AllergensAnnouncement ingredient={ingredients.find(({ key }) => key === changedKey)} />
        </section>
        <div ref={box} className={styles.reviewed}>
          <Checkbox
            labelId="receta.revisar.casilla"
            checked={reviewed}
            onChange={(now) => {
              if (!busy) onReviewed(now);
            }}
            errorTextId={missing ? `${id}-missing` : undefined}
          />
          <Status tone="error" id={`${id}-missing`}>
            {missing && <FormattedMessage id="receta.revisar.casilla.error" />}
          </Status>
        </div>
        <FormPageGroup>
          <Status tone={busy || failureId === undefined ? 'info' : 'error'}>
            {busy ? (
              <FormattedMessage
                id={working === 'publish' ? 'receta.publicar.enviando' : 'receta.form.guardando'}
              />
            ) : (
              failureId !== undefined && (
                <FormattedMessage id={failureId} values={{ ...waitValues }} />
              )
            )}
          </Status>
          {!isPublic && (
            <Button size="detail" labelId="receta.publicar" inactive={busy} onClick={onPublish} />
          )}
          {saveId !== undefined && (
            <Button
              variant={isPublic ? 'primary' : 'secondary'}
              size={isPublic ? 'detail' : 'min'}
              labelId={saveId}
              inactive={busy}
              onClick={onSave}
            />
          )}
        </FormPageGroup>
      </FormPage>
      {sheet !== undefined && (
        <IngredientAllergensSheet
          key={sheet.key}
          open={sheet.open}
          ingredient={sheet.ingredient}
          onClose={() => {
            setSheet({ ...sheet, open: false });
          }}
          onSave={(addedAllergens) => {
            onTell({ ...sheet.ingredient, addedAllergens });
            setChangedKey(sheet.ingredient.key);
            setSheet({ ...sheet, open: false });
          }}
        />
      )}
    </>
  );
}
