import type { RecipeRequest, RecipeResponse } from '@cocotta/contracts';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useLocation } from 'wouter';
import { useHistoryState } from 'wouter/use-browser-location';

import type { ApiClient } from '../../shared/api/client';
import type { MessageId } from '../../shared/i18n/message-ids';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import {
  checkDraft,
  draftOf,
  emptyDraft,
  type DraftErrors,
  type RecipeDraft,
} from './recipe-draft';
import { PHOTO_TYPES, RecipeFormView } from './recipe-form-view';
import { handOverSavedRecipe } from './recipe-handover';
import { formOrigin, recipeHref, RECIPES_PATH, unsavedKeyFrom } from './recipe-routes';
import { RecipeNoticeView } from './recipe-view';
import {
  loadRecipe,
  savePhoto,
  saveRecipe,
  searchIngredients,
  type PhotoErrorId,
  type RecipeOutcome,
} from './recipes';
import { detachUnsaved, forgetUnsaved, keepUnsaved, unsavedRecipes } from './unsaved-recipes';
import { type WaitValues, waitValues } from './wait-values';

interface Props {
  /** The API client of the page, which signs its requests with the token of the session. */
  client: ApiClient;
  /** Where a bug goes, to Sentry. Absent in a build without it. */
  reportError?: ReportHandledError | undefined;
  /** The account signed in, whose unsaved recipes stay in this browser (D-FORMRECOVERY). */
  accountId: () => string | undefined;
}

/** «Nueva receta» at `/recipes/new`, behind `RequireSession`. */
export function NewRecipeContainer(props: Props) {
  return <RecipeForm {...props} />;
}

/** «Editar la receta» at `/recipes/:id/edit`, behind `RequireSession`: it asks for the recipe first. */
export function EditRecipeContainer({ id, ...props }: Props & { id: string }) {
  const { client, reportError, accountId } = props;
  const [load, setLoad] = useState<RecipeOutcome | { readonly kind: 'loading' }>({
    kind: 'loading',
  });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    void loadRecipe({ client, reportError }, id).then((outcome) => {
      if (!current) return;
      if (outcome.kind === 'missing') detachUnsaved(accountId(), id);
      setLoad(outcome);
    });
    return () => {
      current = false;
    };
  }, [client, reportError, accountId, id, attempt]);

  if (load.kind === 'loaded') {
    return (
      <RecipeForm
        recipe={load.recipe}
        {...props}
        onMissing={() => {
          detachUnsaved(accountId(), id);
          setLoad({ kind: 'missing' });
        }}
      />
    );
  }
  return (
    <RecipeNoticeView
      status={load.kind}
      onRetry={() => {
        setLoad({ kind: 'loading' });
        setAttempt((count) => count + 1);
      }}
    />
  );
}

interface RecipeFormProps extends Props {
  /** The recipe to change; without one, the form writes a new one. */
  recipe?: RecipeResponse;
  /** The recipe is no longer there when it is saved. */
  onMissing?: () => void;
}

/** The photo of the form: none, the one that the recipe has, or one that the person has just chosen. */
type Photo =
  | { readonly kind: 'none' }
  | { readonly kind: 'stored'; readonly src: string }
  | { readonly kind: 'chosen'; readonly src: string; readonly file: File };

/** D-PHOTOS. The API checks it again, by its content. */
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

/**
 * The form and what it saves. Nothing is said to be wrong until the person tries to save it; from then
 * on, each error goes as soon as it is put right. Once saved, the page of the recipe takes its place:
 * the one before it in the history, if it was opened from there, so that «Atrás» never comes back to a
 * form that is done (ADR-0012).
 *
 * Every change stays in this browser until the recipe is saved, so that «Mis recetas» can offer to go
 * on with it (D-FORMRECOVERY), also after «Cancelar». The form of a saved recipe goes on with them by
 * itself, as when the page is loaded again or the session expired, and says so: the first key pressed
 * would write over them otherwise. What the person writes while it saves is saved right after.
 *
 * The photo goes after the recipe: if only the
 * photo fails, the recipe is saved, the form says so, and saving again only changes that recipe.
 */
function RecipeForm({ recipe, client, reportError, accountId, onMissing }: RecipeFormProps) {
  const [, navigate] = useLocation();
  const history = useHistoryState<unknown>();
  const origin = formOrigin(history);
  const [asked] = useState(() => unsavedKeyFrom(history));
  const [unsaved] = useState(() => {
    const key = asked ?? recipe?.id;
    return unsavedRecipes(accountId()).find((copy) => copy.key === key);
  });
  // A new recipe gets a key of its own, so that two of them never take the place of each other.
  const [unsavedKey] = useState(() => unsaved?.key ?? recipe?.id ?? crypto.randomUUID());
  const [draft, setDraft] = useState(
    () => unsaved?.draft ?? (recipe === undefined ? emptyDraft() : draftOf(recipe)),
  );
  const [resumed, setResumed] = useState(unsaved !== undefined && asked === undefined);
  // What the form has now, for whoever waits for the API meanwhile.
  const latest = useRef(draft);
  const savedId = useRef(recipe?.id);
  const stored: Photo =
    recipe?.photo == null ? { kind: 'none' } : { kind: 'stored', src: recipe.photo.large };
  const [photo, setPhoto] = useState<Photo>(stored);
  // Whether the person took out a photo. Until that is saved, its description stays, as the photo does.
  const removed = useRef(false);
  const [photoErrorId, setPhotoErrorId] = useState<PhotoErrorId>();
  const [refusals, setRefusals] = useState(0);
  const [saving, setSaving] = useState(false);
  const [failureId, setFailureId] = useState<MessageId>();
  // When a quota of a day has a place again, for the text that says it (ADR-0017).
  const [wait, setWait] = useState<WaitValues>();
  // A ref, and not the state, so that two presses before React renders again save once.
  const busy = useRef(false);
  const onScreen = useOnScreen();
  const search = useCallback(
    (text: string) => searchIngredients({ client, reportError }, text),
    [client, reportError],
  );

  // The browser holds the file of a preview until it is told that nobody needs it.
  const preview = photo.kind === 'chosen' ? photo.src : undefined;
  useEffect(
    () => () => {
      if (preview !== undefined) URL.revokeObjectURL(preview);
    },
    [preview],
  );

  const checked = checkDraft(draft);
  const errors: DraftErrors = refusals === 0 || checked.ok ? {} : checked.errors;

  function keep() {
    keepUnsaved(accountId(), {
      key: unsavedKey,
      recipeId: savedId.current ?? null,
      draft: latest.current,
    });
  }

  function change(next: RecipeDraft) {
    latest.current = next;
    setDraft(next);
    keep();
  }

  function choosePhoto(file: File) {
    // Some devices do not know the type of a file, and then the API decides.
    if (file.type !== '' && !PHOTO_TYPES.includes(file.type)) {
      setPhotoErrorId('receta.form.foto.error.formato');
    } else if (file.size > MAX_PHOTO_BYTES) {
      setPhotoErrorId('receta.form.foto.error.tamano');
    } else {
      setPhotoErrorId(undefined);
      // What was said of the one that the person took out is not said of this one.
      if (photo.kind === 'none' && removed.current && latest.current.photoAlt !== '') {
        change({ ...latest.current, photoAlt: '' });
      }
      setPhoto({ kind: 'chosen', src: URL.createObjectURL(file), file });
    }
  }

  async function save() {
    if (busy.current) return;
    setFailureId(undefined);
    busy.current = true;
    setSaving(true);
    let again = true;
    while (again) {
      const sent = latest.current;
      const ready = checkDraft(sent);
      if (!ready.ok) {
        setRefusals((count) => count + 1);
        break;
      }
      // Nothing is said of a photo that the recipe will not have.
      const photoAlt = photo.kind === 'none' && removed.current ? '' : ready.request.photoAlt;
      again = await send({ ...ready.request, photoAlt }, sent);
    }
    busy.current = false;
    if (onScreen.current) setSaving(false);
  }

  /** Saves `sent`, and says whether the person wrote more meanwhile, which has to be saved too. */
  async function send(request: RecipeRequest, sent: RecipeDraft): Promise<boolean> {
    const outcome = await saveRecipe({ client, reportError }, savedId.current, request);
    if (outcome.kind === 'failed') {
      setWait(waitValues(outcome.retryAfter));
      setFailureId(outcome.errorId);
      return false;
    }
    if (outcome.kind === 'missing') {
      onMissing?.();
      return false;
    }
    const { id } = outcome.recipe;
    savedId.current = id;
    if (latest.current !== sent) {
      // If it fails now, what is kept changes this recipe, and is not a new one.
      keep();
      return true;
    }
    forgetUnsaved(accountId(), unsavedKey);
    // Also if the person left meanwhile: they asked for both to be saved.
    if (photo.kind === 'chosen' || (photo.kind === 'none' && outcome.recipe.photo !== null)) {
      const refused = await savePhoto({ client }, id, photo.kind === 'chosen' ? photo.file : null);
      if (refused !== undefined) {
        const wrong = refused.errorId;
        setWait(waitValues(refused.retryAfter));
        if (photo.kind === 'none') {
          setFailureId(wrong);
          return false;
        }
        if (wrong !== 'receta.form.foto.error.subir') setPhotoErrorId(wrong);
        setFailureId('receta.form.foto.error.subir');
        return false;
      }
    }
    if (!onScreen.current) return false;
    handOverSavedRecipe();
    if (origin === 'recipe') window.history.back();
    else navigate(recipeHref(id), { replace: true });
    return false;
  }

  return (
    <RecipeFormView
      editing={recipe !== undefined}
      draft={draft}
      onChange={change}
      onDiscardChanges={
        resumed && recipe !== undefined
          ? () => {
              const saved = draftOf(recipe);
              latest.current = saved;
              setDraft(saved);
              removed.current = false;
              setPhotoErrorId(undefined);
              setPhoto(stored);
              setResumed(false);
              forgetUnsaved(accountId(), unsavedKey);
            }
          : undefined
      }
      photoSrc={photo.kind === 'none' ? null : photo.src}
      photoErrorId={photoErrorId}
      onChoosePhoto={choosePhoto}
      onRemovePhoto={() => {
        setPhotoErrorId(undefined);
        setPhoto({ kind: 'none' });
        removed.current = true;
      }}
      onBrokenPhoto={() => {
        // The stored one only lost its link, and stays as it is.
        if (photo.kind !== 'chosen') return;
        setPhotoErrorId('receta.form.foto.error.abrir');
        setPhoto(removed.current ? { kind: 'none' } : stored);
      }}
      errors={errors}
      refusals={refusals}
      saving={saving}
      failureId={failureId}
      waitValues={wait}
      search={search}
      onSave={() => {
        void save();
      }}
      onCancel={() => {
        if (origin !== undefined) window.history.back();
        else
          navigate(savedId.current === undefined ? RECIPES_PATH : recipeHref(savedId.current), {
            replace: true,
          });
      }}
    />
  );
}
