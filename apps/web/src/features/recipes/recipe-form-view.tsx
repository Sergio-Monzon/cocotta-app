import { ALLERGENS, allergenReasons, RECIPE_LIMITS } from '@cocotta/domain';
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import type { MessageId } from '../../shared/i18n/message-ids';
import { allergenNameId } from '../../shared/ui/atoms/allergen-tag/allergen-tag';
import { Button } from '../../shared/ui/atoms/button/button';
import { IconButton } from '../../shared/ui/atoms/icon-button/icon-button';
import { Icon } from '../../shared/ui/atoms/icon/icon';
import { LinkButton } from '../../shared/ui/atoms/link-button/link-button';
import { RecipePhoto } from '../../shared/ui/atoms/recipe-photo/recipe-photo';
import { DurationField } from '../../shared/ui/molecules/duration-field/duration-field';
import { RadioGroup } from '../../shared/ui/molecules/radio-group/radio-group';
import { Status } from '../../shared/ui/molecules/status/status';
import { TextArea } from '../../shared/ui/molecules/text-area/text-area';
import { TextField } from '../../shared/ui/molecules/text-field/text-field';
import fieldStyles from '../../shared/ui/molecules/text-field/text-field.module.css';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import { DoubtsSummary, IngredientNote, toldReasons, unconfirmed } from './allergen-doubts';
import { IngredientAllergensSheet } from './ingredient-allergens-sheet';
import { IngredientLine } from './ingredient-line';
import { IngredientSheet, type SearchIngredients } from './ingredient-sheet';
import {
  DRAFT_FIELDS,
  isWritten,
  newKey,
  type Allergen,
  type DraftErrors,
  type DraftIngredient,
  type RecipeDraft,
} from './recipe-draft';
import styles from './recipe-form-view.module.css';
import type { PhotoErrorId } from './recipes';
import type { WaitValues } from './wait-values';

/** What the API takes (D-PHOTOS). Asked for by their names, so that an iPhone gives a JPEG. */
export const PHOTO_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];

interface RecipeFormViewProps {
  /** Whether it changes a saved recipe or writes a new one. */
  editing: boolean;
  draft: RecipeDraft;
  onChange: (draft: RecipeDraft) => void;
  /** Goes back to the saved recipe, while the form goes on by itself with changes that are not saved. */
  onDiscardChanges?: (() => void) | undefined;
  /** The photo that the recipe will have, or `null`. */
  photoSrc: string | null;
  photoErrorId?: PhotoErrorId | undefined;
  onChoosePhoto: (file: File) => void;
  onRemovePhoto: () => void;
  onBrokenPhoto: () => void;
  /** What is wrong, once the person tried to save it. */
  errors: DraftErrors;
  /** How many times the person tried to save it with something wrong: each one moves the focus. */
  refusals: number;
  saving: boolean;
  /** Why it could not be saved, although nothing in it was wrong. */
  failureId?: MessageId | undefined;
  /** When a quota of a day has a place again, for the texts that say it (ADR-0017). */
  waitValues?: WaitValues | undefined;
  search: SearchIngredients;
  onSave: () => void;
  onCancel: () => void;
}

/** The sheet of the ingredients: closed, to add one, or to change one. */
interface SheetState {
  readonly open: boolean;
  /** Another one each time that it opens, so that it starts from nothing. */
  readonly key: number;
  readonly editing?: DraftIngredient | undefined;
}

/** The sheet of the allergens of an ingredient, once it has opened. */
interface AllergensSheetState {
  readonly open: boolean;
  readonly key: number;
  readonly ingredient: DraftIngredient;
}

/**
 * The form of a recipe (G2 § 16, rc7 to rc9), to write one and to change it. Only the title and one
 * ingredient are needed, and everything that is wrong shows at once, under its field.
 *
 * Adding, moving or taking out a line never loses the focus: it goes to that line, to the next one or
 * to the button that adds one. Each place that can take it has a name in `data-focus`.
 */
export function RecipeFormView({
  editing,
  draft,
  onChange,
  onDiscardChanges,
  photoSrc,
  photoErrorId,
  onChoosePhoto,
  onRemovePhoto,
  onBrokenPhoto,
  errors,
  refusals,
  saving,
  failureId,
  waitValues,
  search,
  onSave,
  onCancel,
}: RecipeFormViewProps) {
  const form = useRef<HTMLFormElement>(null);
  const nextFocus = useRef<string>(undefined);
  const [sheet, setSheet] = useState<SheetState>({ open: false, key: 0 });
  const [allergensSheet, setAllergensSheet] = useState<AllergensSheetState>();
  /** The last ingredient whose allergens the person changed, for who does not see its row. */
  const [changedKey, setChangedKey] = useState<string>();

  const wrong = DRAFT_FIELDS.filter((field) => errors[field] !== undefined);
  const firstWrong = wrong[0];
  useEffect(() => {
    if (refusals > 0 && firstWrong !== undefined) focusOn(form.current, firstWrong);
    // Only when the person tries to save it: writing in a field must not move the focus.
  }, [refusals]);
  // With the change that asked for it, and not after the paint: an effect still waiting from the paint
  // before would find the place missing, and nobody would take the focus there.
  useLayoutEffect(() => {
    if (nextFocus.current === undefined) return;
    focusOn(form.current, nextFocus.current);
    nextFocus.current = undefined;
  });

  const set = (changes: Partial<RecipeDraft>) => {
    onChange({ ...draft, ...changes });
  };
  const goTo = (place: string) => {
    nextFocus.current = place;
  };

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!saving) onSave();
      }}
    >
      <FormPage titleId={editing ? 'receta.form.editar' : 'recetas.nueva'}>
        {onDiscardChanges !== undefined && (
          <FormPageGroup>
            <Status tone="info">
              <FormattedMessage id="receta.form.recuperada" />
            </Status>
            <Button
              variant="secondary"
              labelId="receta.form.recuperada.descartar"
              onClick={() => {
                // It goes away with its message, and the title is what always stays.
                form.current?.querySelector('h1')?.focus();
                onDiscardChanges();
              }}
            />
          </FormPageGroup>
        )}
        <FormPageGroup>
          <div data-focus="title">
            <TextField
              labelId="receta.form.titulo"
              value={draft.title}
              onChange={(title) => {
                set({ title });
              }}
              maxLength={RECIPE_LIMITS.title.max}
              {...errorOf(errors.title)}
            />
          </div>
          <Photo
            src={photoSrc}
            errorId={photoErrorId}
            waitValues={waitValues}
            title={draft.title}
            alt={draft.photoAlt}
            onAlt={(photoAlt) => {
              set({ photoAlt });
            }}
            onChoose={onChoosePhoto}
            onRemove={() => {
              goTo('photo');
              onRemovePhoto();
            }}
            onBroken={onBrokenPhoto}
          />
        </FormPageGroup>
        <Ingredients
          draft={draft}
          errorId={errors.ingredients}
          onAdd={() => {
            setSheet(({ key }) => ({ open: true, key: key + 1 }));
          }}
          onEdit={(ingredient) => {
            setSheet(({ key }) => ({ open: true, key: key + 1, editing: ingredient }));
          }}
          onAllergens={(ingredient) => {
            setAllergensSheet((now) => ({ open: true, key: (now?.key ?? 0) + 1, ingredient }));
          }}
          changedKey={changedKey}
          onRemove={(index) => {
            const ingredients = draft.ingredients.filter((_, at) => at !== index);
            goTo(
              ingredients[index] === undefined ? 'ingredients' : `edit-${ingredients[index].key}`,
            );
            set({ ingredients });
          }}
        />
        <Steps draft={draft} set={set} goTo={goTo} />
        <Numbers draft={draft} set={set} errors={errors} />
        <FormPageGroup>
          <RadioGroup
            legendId="receta.form.dificultad"
            value={draft.difficulty === null ? 'none' : draft.difficulty}
            onChange={(chosen) => {
              set({ difficulty: chosen === 'none' ? null : chosen });
            }}
            options={[
              {
                value: 'easy',
                labelId: 'receta.dificultad.facil',
                helpId: 'receta.form.dificultad.facil',
              },
              {
                value: 'medium',
                labelId: 'receta.dificultad.media',
                helpId: 'receta.form.dificultad.media',
              },
              {
                value: 'hard',
                labelId: 'receta.dificultad.dificil',
                helpId: 'receta.form.dificultad.dificil',
              },
              { value: 'none', labelId: 'receta.form.dificultad.quitar' },
            ]}
          />
        </FormPageGroup>
        <Allergens draft={draft} />
        <FormPageGroup>
          <Status tone={failureId !== undefined || firstWrong !== undefined ? 'error' : 'info'}>
            {saving ? (
              <FormattedMessage id="receta.form.guardando" />
            ) : failureId !== undefined ? (
              <FormattedMessage id={failureId} values={{ ...waitValues }} />
            ) : (
              firstWrong !== undefined && (
                // One thing wrong is said again here, beside the button that the person pressed.
                <FormattedMessage
                  id={
                    (wrong.length === 1 ? errors[firstWrong] : undefined) ??
                    'receta.form.error.campos'
                  }
                />
              )
            )}
          </Status>
          <Button type="submit" size="detail" labelId="receta.form.guardar" inactive={saving} />
          <Button variant="neutral" labelId="comun.cancelar" onClick={onCancel} />
          <p className={styles.help}>
            <FormattedMessage id="receta.form.guardar.nota" />
          </p>
        </FormPageGroup>
      </FormPage>
      <IngredientSheet
        key={sheet.key}
        open={sheet.open}
        editing={sheet.editing}
        search={search}
        onClose={() => {
          setSheet((now) => ({ ...now, open: false }));
        }}
        onSave={(ingredient, another) => {
          const known = draft.ingredients.some(({ key }) => key === ingredient.key);
          set({
            ingredients: known
              ? draft.ingredients.map((line) => (line.key === ingredient.key ? ingredient : line))
              : [...draft.ingredients, ingredient],
          });
          setSheet(({ key }) => ({ open: another, key: another ? key + 1 : key }));
        }}
      />
      {allergensSheet !== undefined && (
        <IngredientAllergensSheet
          key={allergensSheet.key}
          open={allergensSheet.open}
          ingredient={allergensSheet.ingredient}
          onClose={() => {
            setAllergensSheet({ ...allergensSheet, open: false });
          }}
          onSave={(addedAllergens) => {
            const changed = { ...allergensSheet.ingredient, addedAllergens };
            // Its button goes away with the last one of an ingredient that the list knows now.
            if (!asksForAllergens(changed)) goTo(`edit-${changed.key}`);
            set({
              ingredients: draft.ingredients.map((line) =>
                line.key === changed.key ? changed : line,
              ),
            });
            setChangedKey(changed.key);
            setAllergensSheet({ ...allergensSheet, open: false });
          }}
        />
      )}
    </form>
  );
}

/** Gives the focus to the field of the place with that name, or to its first button if it has none. */
function focusOn(form: HTMLFormElement | null, place: string): void {
  const at = form?.querySelector(`[data-focus="${place}"]`);
  (at?.querySelector<HTMLElement>('input, textarea') ?? at?.querySelector('button'))?.focus();
}

/**
 * Something of the form that shows only to whoever asks for it, with a button that then goes away: the
 * focus goes to the first field of what it showed. `initially`, it shows what is already written.
 */
function useRevealed<Place extends HTMLElement>(initially: boolean) {
  const [revealed, setRevealed] = useState(initially);
  const place = useRef<Place>(null);
  const pressed = useRef(false);
  useLayoutEffect(() => {
    if (pressed.current) place.current?.querySelector<HTMLElement>('input, button')?.focus();
    pressed.current = false;
  }, [revealed]);
  return {
    revealed,
    setRevealed,
    place,
    /** What its button does. */
    reveal: () => {
      pressed.current = true;
      setRevealed(true);
    },
  };
}

/** The prop of a field with an error, or none: the field tells both apart. */
const errorOf = (errorId: MessageId | undefined) => (errorId === undefined ? {} : { errorId });

/** A section of the form, with its title. */
function Section({ titleId, children }: { titleId: MessageId; children: ReactNode }) {
  return (
    <FormPageGroup>
      <h2 className={styles.heading}>
        <FormattedMessage id={titleId} />
      </h2>
      {children}
    </FormPageGroup>
  );
}

interface PhotoProps {
  src: string | null;
  errorId: PhotoErrorId | undefined;
  waitValues: WaitValues | undefined;
  /** The title of the recipe, which names the photo until its author says what it shows. */
  title: string;
  /** What it shows, as its author writes it. */
  alt: string;
  onAlt: (alt: string) => void;
  onChoose: (file: File) => void;
  onRemove: () => void;
  onBroken: () => void;
}

/**
 * The photo (rc7), which is seen before it is sent. The browser's own field for a file has a text that
 * the catalog does not write, so a button opens it and the field stays out of sight and of the way.
 *
 * Almost nobody would say what it shows, or would repeat the title, so only whoever wants to is asked.
 * Until then its name is the one of the page of the recipe.
 */
function Photo({
  src,
  errorId,
  waitValues,
  title,
  alt,
  onAlt,
  onChoose,
  onRemove,
  onBroken,
}: PhotoProps) {
  const intl = useIntl();
  const labelTextId = useId();
  const { revealed, setRevealed, place, reveal } = useRevealed<HTMLDivElement>(alt !== '');
  // The photo that the description was written for: another one asks to look at it again.
  const [described, setDescribed] = useState(src);
  if (described === null && src !== null) setDescribed(src);
  const changed = alt !== '' && src !== null && described !== null && src !== described;
  const titulo = title.trim();
  const automatic =
    titulo === ''
      ? intl.formatMessage({ id: 'receta.foto.alt.sin_titulo' })
      : intl.formatMessage({ id: 'receta.foto.alt' }, { titulo });
  const file = useRef<HTMLInputElement>(null);
  return (
    // The group says what «Quitarla» takes out.
    <div role="group" aria-labelledby={labelTextId} className={styles.photo}>
      <p id={labelTextId} className={styles.label}>
        <FormattedMessage id="receta.form.foto" />
      </p>
      <input
        ref={file}
        type="file"
        accept={PHOTO_TYPES.join(',')}
        hidden
        onChange={(event) => {
          const chosen = event.target.files?.[0];
          // So that choosing the same file again, after an error, is a change too.
          event.target.value = '';
          if (chosen !== undefined) onChoose(chosen);
        }}
      />
      {src !== null && (
        <RecipePhoto
          src={src}
          alt={alt === '' ? automatic : alt}
          size="detail"
          onBroken={onBroken}
        />
      )}
      {/* One button all along, so that it keeps the focus when the first photo comes. */}
      <div className={src === null ? styles.wide : styles.columns}>
        <div data-focus="photo" className={styles.wide}>
          <Button
            variant="secondary"
            labelId={src === null ? 'receta.form.foto.elegir' : 'receta.form.foto.cambiar'}
            onClick={() => file.current?.click()}
          />
        </div>
        {src !== null && (
          <Button
            variant="neutral"
            labelId="receta.form.foto.quitar"
            onClick={() => {
              setRevealed(false);
              setDescribed(null);
              onRemove();
            }}
          />
        )}
      </div>
      {src === null && (
        <p className={styles.help}>
          <FormattedMessage id="receta.form.foto.ayuda" />
        </p>
      )}
      <Status tone="error">
        {errorId !== undefined && <FormattedMessage id={errorId} values={{ ...waitValues }} />}
      </Status>
      <Status tone="info">{changed && <FormattedMessage id="receta.form.foto.cambiada" />}</Status>
      {src !== null &&
        (revealed || alt !== '' ? (
          <div ref={place}>
            <TextField
              labelId="receta.form.foto.alt"
              helpId="receta.form.foto.alt.ayuda"
              value={alt}
              onChange={(text) => {
                // Emptied, it stays to write in.
                setRevealed(true);
                setDescribed(src);
                onAlt(text);
              }}
              maxLength={RECIPE_LIMITS.photoAlt}
            />
          </div>
        ) : (
          <Button
            variant="neutral"
            icon="plus"
            labelId="receta.form.foto.describir"
            onClick={reveal}
          />
        ))}
    </div>
  );
}

interface IngredientsProps {
  draft: RecipeDraft;
  errorId: MessageId | undefined;
  onAdd: () => void;
  onEdit: (ingredient: DraftIngredient) => void;
  onAllergens: (ingredient: DraftIngredient) => void;
  /** The ingredient whose allergens the person has just changed. */
  changedKey: string | undefined;
  onRemove: (index: number) => void;
}

/**
 * Whether the person can say which allergens an ingredient has: only of one that the list does not know,
 * or of one that the list learned later, to put right what they said (ADR-0018 § 3).
 */
const asksForAllergens = ({ linked, addedAllergens }: DraftIngredient) =>
  !linked || addedAllergens.length > 0;

/**
 * The ingredients, each one as a sentence, with the buttons that change it and take it out (rc7), and the
 * one that says the allergens of an ingredient that the list does not know (i1 of M4).
 */
function Ingredients({
  draft,
  errorId,
  onAdd,
  onEdit,
  onAllergens,
  changedKey,
  onRemove,
}: IngredientsProps) {
  const intl = useIntl();
  const listOf = (allergens: readonly Allergen[]) =>
    intl.formatList(
      allergens.map((one) => intl.formatMessage({ id: allergenNameId(one) })),
      { type: 'conjunction' },
    );
  const changed = draft.ingredients.find(({ key }) => key === changedKey);
  /** What that ingredient has now, also what Cocotta knows. */
  const has = ALLERGENS.filter(
    (one) => changed?.contains.includes(one) || changed?.addedAllergens.includes(one),
  );
  const full = draft.ingredients.length >= RECIPE_LIMITS.ingredients;
  const [refused, setRefused] = useState(false);
  return (
    <Section titleId="receta.ingredientes">
      {draft.ingredients.length > 0 && (
        // A list without marks is no list for VoiceOver unless it says so.
        <ul role="list" className={styles.list}>
          {draft.ingredients.map((ingredient, index) => (
            <li key={ingredient.key} className={styles.line}>
              <div className={styles.text}>
                <IngredientLine
                  name={ingredient.name}
                  quantity={ingredient.quantity}
                  unit={ingredient.unit}
                />
                {ingredient.note !== '' && <p className={styles.help}>{ingredient.note}</p>}
                <IngredientNote linked={ingredient.linked} mayContain={ingredient.mayContain} />
                {ingredient.addedAllergens.length > 0 && (
                  <p className={styles.help}>
                    <FormattedMessage
                      id="ingrediente.alergenos.segun_tu"
                      values={{ lista: listOf(ingredient.addedAllergens) }}
                    />
                  </p>
                )}
                {asksForAllergens(ingredient) && (
                  <div className={styles.link}>
                    <LinkButton
                      labelId="ingrediente.alergenos.indicar"
                      nameId="ingrediente.alergenos.indicar.a11y"
                      values={{
                        modo: ingredient.addedAllergens.length > 0 ? 'cambiar' : 'indicar',
                        ingrediente: ingredient.name,
                      }}
                      onClick={() => {
                        onAllergens(ingredient);
                      }}
                    />
                  </div>
                )}
              </div>
              <span data-focus={`edit-${ingredient.key}`}>
                <IconButton
                  name="pencil"
                  labelId="ingrediente.editar.a11y"
                  values={{ ingrediente: ingredient.name }}
                  onClick={() => {
                    onEdit(ingredient);
                  }}
                />
              </span>
              <IconButton
                name="trash-2"
                labelId="ingrediente.quitar.a11y"
                values={{ ingrediente: ingredient.name }}
                onClick={() => {
                  onRemove(index);
                }}
              />
            </li>
          ))}
        </ul>
      )}
      {/* The row changes far from the button that has the focus. */}
      <p role="status" className={fieldStyles.hiddenLabel}>
        {changed !== undefined && (
          <FormattedMessage
            id="ingrediente.alergenos.anuncio"
            values={{
              ingrediente: changed.name,
              lista:
                has.length > 0
                  ? listOf(has)
                  : intl.formatMessage({
                      id: changed.linked
                        ? 'receta.alergenos.ninguno'
                        : 'ingrediente.alergenos.sin_indicar',
                    }),
            }}
          />
        )}
      </p>
      <Status tone={errorId === undefined ? 'info' : 'error'}>
        {errorId !== undefined ? (
          <FormattedMessage id={errorId} />
        ) : (
          full && refused && <FormattedMessage id="ingrediente.limite" />
        )}
      </Status>
      <div data-focus="ingredients" className={styles.wide}>
        <Button
          variant="secondary"
          icon="plus"
          labelId="ingrediente.anadir"
          inactive={full}
          onClick={onAdd}
          onInactiveClick={() => {
            setRefused(true);
          }}
        />
      </div>
    </Section>
  );
}

interface PartProps {
  draft: RecipeDraft;
  set: (changes: Partial<RecipeDraft>) => void;
  /** Where the focus goes once the change is on the page. */
  goTo: (place: string) => void;
}

/** The steps, which go up, go down or go away with the buttons beside their label (rc8). */
function Steps({ draft, set, goTo }: PartProps) {
  const { steps } = draft;
  const full = steps.length >= RECIPE_LIMITS.steps;
  const [notice, setNotice] = useState<{ textId: MessageId; n: number }>();

  function move(index: number, by: 1 | -1) {
    const step = steps[index];
    const other = steps[index + by];
    if (step === undefined || other === undefined) return;
    const moved = [...steps];
    moved[index] = other;
    moved[index + by] = step;
    // On the same button, unless the step reached the end where that button goes away.
    const last = index + by === (by === 1 ? steps.length - 1 : 0);
    goTo(`${(by === 1) === last ? 'up' : 'down'}-${step.key}`);
    setNotice({ textId: 'receta.form.paso.movido', n: index + by + 1 });
    set({ steps: moved });
  }

  return (
    <Section titleId="receta.pasos">
      {steps.map((step, index) => {
        const values = { n: index + 1 };
        return (
          <div key={step.key} data-focus={`step-${step.key}`}>
            <TextArea
              labelId="receta.form.paso"
              labelValues={values}
              actions={
                <>
                  {index > 0 && (
                    <span data-focus={`up-${step.key}`}>
                      <IconButton
                        name="arrow-up"
                        labelId="receta.form.paso.subir.a11y"
                        values={values}
                        onClick={() => {
                          move(index, -1);
                        }}
                      />
                    </span>
                  )}
                  {index < steps.length - 1 && (
                    <span data-focus={`down-${step.key}`}>
                      <IconButton
                        name="arrow-down"
                        labelId="receta.form.paso.bajar.a11y"
                        values={values}
                        onClick={() => {
                          move(index, 1);
                        }}
                      />
                    </span>
                  )}
                  <IconButton
                    name="trash-2"
                    labelId="receta.form.paso.quitar.a11y"
                    values={values}
                    onClick={() => {
                      const left = steps.filter(({ key }) => key !== step.key);
                      goTo(left[index] === undefined ? 'steps' : `step-${left[index].key}`);
                      setNotice(undefined);
                      set({ steps: left });
                    }}
                  />
                </>
              }
              value={step.text}
              maxLength={RECIPE_LIMITS.step}
              onChange={(text) => {
                set({ steps: steps.map((now) => (now.key === step.key ? { ...now, text } : now)) });
              }}
            />
          </div>
        );
      })}
      <Status tone={notice?.textId === 'receta.form.paso.movido' ? 'success' : 'info'}>
        {notice !== undefined && <FormattedMessage id={notice.textId} values={{ n: notice.n }} />}
      </Status>
      <div data-focus="steps" className={styles.wide}>
        <Button
          variant="secondary"
          icon="plus"
          labelId="receta.form.paso.anadir"
          inactive={full}
          onClick={() => {
            const step = { key: newKey(), text: '' };
            goTo(`step-${step.key}`);
            setNotice(undefined);
            set({ steps: [...steps, step] });
          }}
          onInactiveClick={() => {
            setNotice({ textId: 'receta.form.paso.limite', n: 0 });
          }}
        />
      </div>
    </Section>
  );
}

/**
 * The times and the servings (rc8). One question is enough for most recipes, so the time spent cooking
 * shows only to whoever asks for it, or when the recipe already has it.
 */
function Numbers({ draft, set, errors }: Omit<PartProps, 'goTo'> & { errors: DraftErrors }) {
  const { totalTime, activeTime } = draft;
  const { revealed, setRevealed, place, reveal } = useRevealed<HTMLDivElement>(
    isWritten(activeTime),
  );
  return (
    <Section titleId="receta.form.tiempo">
      <div data-focus="totalTime">
        <DurationField
          legendId="receta.form.tiempo.total"
          helpId="receta.form.tiempo.total.ayuda"
          value={totalTime}
          onChange={(time) => {
            set({ totalTime: time });
          }}
          {...errorOf(errors.totalTime)}
        />
      </div>
      {revealed || isWritten(activeTime) ? (
        <div ref={place} data-focus="activeTime">
          <DurationField
            legendId="receta.form.tiempo.activo"
            helpId="receta.form.tiempo.activo.ayuda"
            value={activeTime}
            onChange={(time) => {
              // Emptied, it stays to write in.
              setRevealed(true);
              set({ activeTime: time });
            }}
            {...errorOf(errors.activeTime)}
          />
        </div>
      ) : (
        <Button
          variant="neutral"
          icon="plus"
          labelId="receta.form.tiempo.activo.anadir"
          onClick={reveal}
        />
      )}
      <div data-focus="servings">
        <TextField
          kind="count"
          labelId="receta.form.raciones"
          value={draft.servings}
          onChange={(servings) => {
            set({ servings });
          }}
          {...errorOf(errors.servings)}
        />
      </div>
    </Section>
  );
}

/**
 * The allergens (rc9), each with why the recipe has it. Those that the list knows have a lock, because
 * nobody can take them out (D-ALLERGENLOCK): whoever uses another product changes the ingredient. Those
 * that the person says of an ingredient are changed in its row (D-INGALLERGENS).
 */
function Allergens({ draft }: Pick<PartProps, 'draft'>) {
  const intl = useIntl();
  const { ingredients } = draft;
  const known = allergenReasons(ingredients);
  const told = toldReasons(ingredients);
  const namesOf = (reasons: typeof known, allergen: Allergen) =>
    reasons.find((reason) => reason.allergen === allergen)?.ingredients;
  const rows = ALLERGENS.map((allergen) => ({
    allergen,
    known: namesOf(known, allergen),
    told: namesOf(told, allergen),
  })).filter((row) => row.known !== undefined || row.told !== undefined);
  const id = useId();
  if (rows.length === 0 && unconfirmed(ingredients) === 0) return null;
  const reason = (reasonId: MessageId, names: readonly string[]) => (
    <p className={styles.help}>
      <FormattedMessage
        id={reasonId}
        values={{ ingredientes: intl.formatList(names, { type: 'conjunction' }) }}
      />
    </p>
  );

  return (
    <Section titleId="receta.form.alergenos">
      {rows.length > 0 && (
        <div>
          <h3 id={`${id}-rows`} className={styles.label}>
            <FormattedMessage id="receta.form.alergenos.fijos" />
          </h3>
          <ul role="list" aria-labelledby={`${id}-rows`} className={styles.list}>
            {rows.map((row) => (
              <li key={row.allergen} className={styles.fixed}>
                <Icon name={row.known === undefined ? 'unlink' : 'lock'} />
                <div className={styles.text}>
                  <p className={styles.allergen}>
                    <FormattedMessage id={allergenNameId(row.allergen)} />
                  </p>
                  {row.known !== undefined && reason('receta.form.alergenos.motivo', row.known)}
                  {row.told !== undefined &&
                    reason('receta.form.alergenos.motivo.segun_tu', row.told)}
                </div>
              </li>
            ))}
          </ul>
          {known.length > 0 && (
            <p className={styles.help}>
              <FormattedMessage id="receta.form.alergenos.fijos.ayuda" />
            </p>
          )}
        </div>
      )}
      <DoubtsSummary ingredients={ingredients} declared={rows.length > 0} live />
    </Section>
  );
}
