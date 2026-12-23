import { RECIPE_LIMITS } from '@cocotta/domain';
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import type { MessageId } from '../../shared/i18n/message-ids';
import { Button } from '../../shared/ui/atoms/button/button';
import { IconButton } from '../../shared/ui/atoms/icon-button/icon-button';
import { RecipePhoto } from '../../shared/ui/atoms/recipe-photo/recipe-photo';
import { DurationField } from '../../shared/ui/molecules/duration-field/duration-field';
import { RadioGroup } from '../../shared/ui/molecules/radio-group/radio-group';
import { Status } from '../../shared/ui/molecules/status/status';
import { TextArea } from '../../shared/ui/molecules/text-area/text-area';
import { TextField } from '../../shared/ui/molecules/text-field/text-field';
import { FormPage, FormPageGroup } from '../../shared/ui/templates/form-page/form-page';
import { IngredientNote } from './allergen-doubts';
import { IngredientAllergensSheet } from './ingredient-allergens-sheet';
import { IngredientLine } from './ingredient-line';
import { IngredientSheet, type SearchIngredients } from './ingredient-sheet';
import {
  DRAFT_FIELDS,
  gapsOf,
  isWritten,
  newKey,
  type DraftErrors,
  type DraftIngredient,
  type Purpose,
  type RecipeDraft,
} from './recipe-draft';
import styles from './recipe-form-view.module.css';
import type { PhotoErrorId } from './recipes';
import { AllergensAnnouncement, asksForAllergens, ToldAllergens } from './told-allergens';
import type { WaitValues } from './wait-values';

/** What the API takes (D-PHOTOS). Asked for by their names, so that an iPhone gives a JPEG. */
export const PHOTO_TYPES: readonly string[] = ['image/jpeg', 'image/png', 'image/webp'];

/** A place of the form that can take the focus when it opens, instead of its title. */
export type FormPlace = 'ingredients-title' | 'photo';

interface RecipeFormViewProps {
  /** Whether it changes a saved recipe or writes a new one. */
  editing: boolean;
  /** Whether anyone can see the recipe as it is saved. */
  isPublic: boolean;
  /** Where the review sends the person, if it is not to the start. */
  place?: FormPlace | undefined;
  draft: RecipeDraft;
  onChange: (draft: RecipeDraft) => void;
  /** Goes back to the saved recipe, while the form goes on by itself with changes that are not saved. */
  onDiscardChanges?: (() => void) | undefined;
  /** The photo that the recipe will have, or `null`. */
  photoSrc: string | null;
  photoErrorId?: PhotoErrorId | undefined;
  /** The person had chosen a photo, which this browser never keeps. */
  photoLost: boolean;
  onChoosePhoto: (file: File) => void;
  onRemovePhoto: () => void;
  onBrokenPhoto: () => void;
  /** What is wrong, once the person tried to save it or to publish it. */
  errors: DraftErrors;
  /** How many times the person tried it with something wrong: each one moves the focus. */
  refusals: number;
  /** What they pressed then, which the errors name. */
  purpose: Purpose;
  /** It is being saved: nothing that sends it does anything. */
  working: boolean;
  /** Why it could not be saved, although nothing in it was wrong. */
  failureId?: MessageId | undefined;
  /** When a quota of a day has a place again, for the texts that say it (ADR-0017). */
  waitValues?: WaitValues | undefined;
  search: SearchIngredients;
  /** Whether what changed in a public recipe has to be reviewed before it is saved. */
  needsReview: boolean;
  /** Saves it as it is seen now, or goes on to the review if it needs one. */
  onSave: () => void;
  /** Goes on to the review, to publish it. */
  onReview: () => void;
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
 * The form of a recipe (G2 § 16, rc7 to rc9, and D-PUBLISHFLOW), to write one and to change it. Only the
 * title and one ingredient are needed to save it, and the steps and the difficulty too to publish it:
 * what is missing for that is said once, under the buttons. Everything that is wrong shows at once,
 * under its field. Who sees the recipe is decided with the button that is pressed at the end.
 *
 * Adding, moving or taking out a line never loses the focus: it goes to that line, to the next one or
 * to the button that adds one. Each place that can take it has a name in `data-focus`.
 */
export function RecipeFormView({
  editing,
  isPublic,
  place,
  draft,
  onChange,
  onDiscardChanges,
  photoSrc,
  photoErrorId,
  photoLost,
  onChoosePhoto,
  onRemovePhoto,
  onBrokenPhoto,
  errors,
  refusals,
  purpose,
  working,
  failureId,
  waitValues,
  search,
  needsReview,
  onSave,
  onReview,
}: RecipeFormViewProps) {
  const form = useRef<HTMLFormElement>(null);
  const nextFocus = useRef<string>(undefined);
  const missingId = useId();
  const noteId = useId();
  const [sheet, setSheet] = useState<SheetState>({ open: false, key: 0 });
  const [allergensSheet, setAllergensSheet] = useState<AllergensSheetState>();
  /** The last ingredient whose allergens the person changed, for who does not see its row. */
  const [changedKey, setChangedKey] = useState<string>();

  const wrong = DRAFT_FIELDS.filter((field) => errors[field] !== undefined);
  const firstWrong = wrong[0];
  // Two steps can be empty, and one that says something is enough.
  const firstStep = draft.steps[0];
  useEffect(() => {
    if (refusals === 0 || firstWrong === undefined) return;
    const step = firstWrong === 'steps' && firstStep !== undefined;
    focusOn(form.current, step ? `step-${firstStep.key}` : firstWrong);
    // Only when the person tries it: writing in a field must not move the focus.
  }, [refusals]);
  // After the title, which takes the focus of each screen that opens.
  useLayoutEffect(() => {
    if (place !== undefined) focusOn(form.current, place);
    // Only as it opens.
  }, []);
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
  const goTo = (next: string) => {
    nextFocus.current = next;
  };

  const gaps = isPublic ? [] : gapsOf(draft);
  // Each error says it already.
  const saysMissing =
    gaps.length > 0 && errors.steps === undefined && errors.difficulty === undefined;
  const onlyWrong = wrong.length === 1 && firstWrong !== undefined ? errors[firstWrong] : undefined;
  const failed = failureId !== undefined || firstWrong !== undefined;
  const saysNote = isPublic && !needsReview;

  return (
    <form
      ref={form}
      noValidate
      onSubmit={(event) => {
        event.preventDefault();
        if (!working) onSave();
      }}
    >
      <FormPage
        titleId={editing ? 'receta.form.editar' : 'recetas.nueva'}
        leadId={isPublic ? undefined : 'receta.form.privada'}
      >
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
            lost={photoLost}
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
        <Steps draft={draft} set={set} goTo={goTo} errorId={errors.steps} />
        <FormPageGroup>
          <div data-focus="difficulty">
            <RadioGroup
              legendId="receta.form.dificultad"
              errorId={errors.difficulty}
              value={
                draft.difficulty === null && !isPublic ? 'none' : (draft.difficulty ?? undefined)
              }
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
                // A public one always says it.
                ...(isPublic
                  ? []
                  : [
                      { value: 'none' as const, labelId: 'receta.form.dificultad.quitar' as const },
                    ]),
              ]}
            />
          </div>
        </FormPageGroup>
        <Numbers draft={draft} set={set} errors={errors} />
        <FormPageGroup>
          {/* One thing wrong is said again here, beside the button that the person pressed. */}
          <Status
            tone={failed && !working ? 'error' : 'info'}
            quiet={!working && failureId === undefined && onlyWrong !== undefined}
          >
            {working ? (
              <FormattedMessage id="receta.form.guardando" />
            ) : failureId !== undefined ? (
              <FormattedMessage id={failureId} values={{ ...waitValues }} />
            ) : (
              firstWrong !== undefined && (
                <FormattedMessage
                  id={
                    onlyWrong ??
                    (purpose === 'publish'
                      ? 'receta.publicar.error.campos'
                      : 'receta.form.error.campos')
                  }
                />
              )
            )}
          </Status>
          {isPublic ? (
            <Button
              type="submit"
              size="detail"
              labelId={needsReview ? 'receta.revisar.cambios' : 'receta.form.guardar'}
              inactive={working}
              aria-describedby={saysNote ? noteId : undefined}
            />
          ) : (
            <>
              {/* Not the one that Intro presses: that one never lets anybody see the recipe. */}
              <Button
                size="detail"
                labelId="receta.revisar"
                inactive={working}
                aria-describedby={saysMissing ? missingId : undefined}
                onClick={onReview}
              />
              <Button
                type="submit"
                variant="secondary"
                labelId={editing ? 'receta.form.guardar' : 'receta.form.guardar.privada'}
                inactive={working}
              />
            </>
          )}
          {saysNote && (
            <p id={noteId} className={styles.help}>
              <FormattedMessage id="receta.form.guardar.nota" />
            </p>
          )}
          {saysMissing && (
            <p id={missingId} className={styles.help}>
              <FormattedMessage
                id="receta.form.falta"
                values={{
                  falta: gaps.length > 1 ? 'todo' : gaps[0] === 'steps' ? 'pasos' : 'dificultad',
                }}
              />
            </p>
          )}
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

/** Gives the focus to the field of the place with that name, to its first button or to itself. */
function focusOn(form: HTMLFormElement | null, place: string): void {
  const at = form?.querySelector<HTMLElement>(`[data-focus="${place}"]`);
  const field = at?.querySelector<HTMLElement>('input:not([type="file"]), textarea');
  (field ?? at?.querySelector('button') ?? at)?.focus();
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
function Section({
  titleId,
  place,
  children,
}: {
  titleId: MessageId;
  /** The name of its title, for one that can take the focus. */
  place?: FormPlace;
  children: ReactNode;
}) {
  return (
    <FormPageGroup>
      <h2
        className={styles.heading}
        data-focus={place}
        tabIndex={place === undefined ? undefined : -1}
      >
        <FormattedMessage id={titleId} />
      </h2>
      {children}
    </FormPageGroup>
  );
}

interface PhotoProps {
  src: string | null;
  errorId: PhotoErrorId | undefined;
  /** The one that the person chose before is lost, and nothing else. */
  lost: boolean;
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
  lost,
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
  const errorTextId = useId();
  const lostTextId = useId();
  // One render after the form, so that its live region is there before the message goes in.
  const [saysLost, setSaysLost] = useState(false);
  useEffect(() => {
    setSaysLost(lost);
  }, [lost]);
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
      {src === null && (
        <p className={styles.help}>
          <FormattedMessage id="receta.form.foto.sin" />
        </p>
      )}
      {/* One button all along, so that it keeps the focus when the first photo comes. */}
      <div className={src === null ? styles.wide : styles.columns}>
        <div data-focus="photo" className={styles.wide}>
          <Button
            variant="secondary"
            labelId={src === null ? 'receta.form.foto.elegir' : 'receta.form.foto.cambiar'}
            aria-describedby={
              errorId !== undefined ? errorTextId : saysLost ? lostTextId : undefined
            }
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
      <Status tone="error" id={errorTextId}>
        {errorId !== undefined && <FormattedMessage id={errorId} values={{ ...waitValues }} />}
      </Status>
      <Status tone="info" id={lostTextId}>
        {saysLost && <FormattedMessage id="receta.form.foto.perdida" />}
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
  const full = draft.ingredients.length >= RECIPE_LIMITS.ingredients;
  const [refused, setRefused] = useState(false);
  return (
    <Section titleId="receta.ingredientes" place="ingredients-title">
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
                <ToldAllergens ingredient={ingredient} onTell={onAllergens} />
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
      <AllergensAnnouncement ingredient={draft.ingredients.find(({ key }) => key === changedKey)} />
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
function Steps({ draft, set, goTo, errorId }: PartProps & { errorId: MessageId | undefined }) {
  const { steps } = draft;
  const errorTextId = useId();
  const describedBy = errorId === undefined ? undefined : errorTextId;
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
              errorTextId={index === 0 ? describedBy : undefined}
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
      <Status tone="error" id={errorTextId}>
        {errorId !== undefined && <FormattedMessage id={errorId} />}
      </Status>
      <div data-focus="steps" className={styles.wide}>
        <Button
          variant="secondary"
          icon="plus"
          labelId="receta.form.paso.anadir"
          aria-describedby={steps.length === 0 ? describedBy : undefined}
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
 * The times and the servings (rc8), only for whoever wants to say them. One question is enough for most recipes, so the time spent cooking
 * shows only to whoever asks for it, or when the recipe already has it.
 */
function Numbers({ draft, set, errors }: Omit<PartProps, 'goTo'> & { errors: DraftErrors }) {
  const { totalTime, activeTime, servings } = draft;
  const written = isWritten(totalTime) || isWritten(activeTime) || servings.trim() !== '';
  const whole = useRevealed<HTMLDivElement>(written);
  const { revealed, setRevealed, place, reveal } = useRevealed<HTMLDivElement>(
    isWritten(activeTime),
  );
  const keepOpen = () => {
    // Emptied, they stay to write in.
    whole.setRevealed(true);
  };
  if (!whole.revealed && !written) {
    return (
      <FormPageGroup>
        <Button
          variant="secondary"
          icon="plus"
          labelId="receta.form.tiempo.anadir"
          onClick={whole.reveal}
        />
      </FormPageGroup>
    );
  }
  return (
    <Section titleId="receta.form.tiempo">
      <div ref={whole.place} data-focus="totalTime">
        <DurationField
          legendId="receta.form.tiempo.total"
          helpId="receta.form.tiempo.total.ayuda"
          value={totalTime}
          onChange={(time) => {
            keepOpen();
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
              keepOpen();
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
          value={servings}
          onChange={(text) => {
            keepOpen();
            set({ servings: text });
          }}
          {...errorOf(errors.servings)}
        />
      </div>
    </Section>
  );
}
