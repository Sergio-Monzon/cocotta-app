import type { RecipeRequest, RecipeResponse } from '@cocotta/contracts';
import { needsAllergenReview } from '@cocotta/domain';
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useHistoryState } from 'wouter/use-browser-location';

import type { ApiClient } from '../../shared/api/client';
import type { MessageId } from '../../shared/i18n/message-ids';
import type { ReportHandledError } from '../../shared/observability/report-errors';
import { useOnScreen } from '../../shared/ui/screen/use-on-screen';
import { loadAccount } from '../settings/settings';
import {
  changesOnlyAllergens,
  checkDraft,
  draftOf,
  emptyDraft,
  gapsOf,
  withTold,
  type Purpose,
  type RecipeDraft,
} from './recipe-draft';
import { PHOTO_TYPES, RecipeFormView, type FormPlace } from './recipe-form-view';
import { announceRecipeChange, handOverRecipe, type RecipeNotice } from './recipe-handover';
import { RecipeReviewView } from './recipe-review-view';
import {
  recipeHref,
  RECIPES_PATH,
  reviewOrigin,
  unsavedKeyFrom,
  type RecipeStep,
} from './recipe-routes';
import { useRecipeScreens } from './recipe-screens';
import {
  loadRecipe,
  publishRecipe,
  savePhoto,
  saveRecipe,
  searchIngredients,
  unpublishRecipe,
  type PhotoErrorId,
  type PhotoRefusal,
} from './recipes';
import { forgetUnsaved, keepUnsaved, unsavedRecipes } from './unsaved-recipes';
import { type WaitValues, waitValues } from './wait-values';

interface RecipeEditorProps {
  step: RecipeStep;
  client: ApiClient;
  reportError?: ReportHandledError | undefined;
  accountId: () => string | undefined;
  /** The recipe to change; without one, it writes a new one. */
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

/** What is wrong with the photo itself, which the person puts right in the form. */
const PHOTO_FAULTS: readonly PhotoErrorId[] = [
  'receta.form.foto.error.formato',
  'receta.form.foto.error.tamano',
  'receta.form.foto.error.abrir',
];

const storedPhoto = (recipe: RecipeResponse | undefined): Photo =>
  recipe?.photo == null ? { kind: 'none' } : { kind: 'stored', src: recipe.photo.large };

/**
 * The form of a recipe and its review (D-PUBLISHFLOW, ADR-0018), which are two screens of one thing: what
 * is written, the photo and the box stay while the person goes from one to the other. Nothing is saved
 * nor published until they press a button that says so, and then it is in this order: the recipe, its
 * photo and, if they asked for it, its publication. Each part that is done is not done again when they
 * try again, so no recipe is saved twice.
 *
 * Nothing is said to be wrong until the person tries to save or to publish it; from then on, each error
 * goes as soon as it is put right. Once done, the page of the recipe takes its place, so that «Atrás»
 * never comes back to a form that is done (ADR-0012).
 *
 * Every change stays in this browser until the recipe is saved, so that «Mis recetas» can offer to go
 * on with it (D-FORMRECOVERY). The form of a saved recipe goes on with them by itself, as when the page
 * is loaded again or the session expired, and says so: the first key pressed would write over them
 * otherwise. What the person writes while it saves is saved right after.
 */
export function RecipeEditor({
  step,
  recipe,
  client,
  reportError,
  accountId,
  onMissing,
}: RecipeEditorProps) {
  const history = useHistoryState<unknown>();
  // The screen that is open now, for what ends after the person went to the other one.
  const shown = useRef(step);
  useLayoutEffect(() => {
    shown.current = step;
  }, [step]);
  const screens = useRecipeScreens(recipe?.id);
  const [asked] = useState(() => unsavedKeyFrom(history));
  const [unsaved] = useState(() => {
    const key = asked ?? recipe?.id;
    return unsavedRecipes(accountId()).find((copy) => copy.key === key);
  });
  // A new recipe gets a key of its own, so that two of them never take the place of each other.
  const [unsavedKey] = useState(() => unsaved?.key ?? recipe?.id ?? crypto.randomUUID());
  const lostPhoto = unsaved?.photoChosen === true;
  const [draft, setDraft] = useState<RecipeDraft>(() => {
    if (unsaved === undefined) return recipe === undefined ? emptyDraft() : draftOf(recipe);
    // What was said of the photo that is lost is not said of the one that the recipe has.
    return lostPhoto && recipe !== undefined
      ? { ...unsaved.draft, photoAlt: recipe.photoAlt }
      : unsaved.draft;
  });
  // What the form has now, for whoever waits for the API meanwhile.
  const latest = useRef(draft);
  // «Seguir» already said it. Loading the review again comes back to the form, which says it too.
  const [resumed, setResumed] = useState(
    unsaved !== undefined && (asked === undefined || step === 'review'),
  );

  // The recipe as the API last gave it: `undefined` while a new one is not saved.
  const [saved, setSaved] = useState(recipe);
  const lastSaved = useRef(recipe);
  function know(now: RecipeResponse) {
    lastSaved.current = now;
    setSaved(now);
  }
  // Whether nobody can tell if it is public: the answer to publishing it never came.
  const uncertain = useRef(false);

  const [photo, setPhotoNow] = useState<Photo>(() => storedPhoto(recipe));
  const latestPhoto = useRef(photo);
  // The one that the API already has, so that trying again does not send it again.
  const sentPhoto = useRef<Photo>(undefined);
  // Whether the person took out a photo. Until that is saved, its description stays, as the photo does.
  const removed = useRef(false);
  const [photoLost, setPhotoLostNow] = useState(lostPhoto);
  const latestLost = useRef(photoLost);
  const [photoErrorId, setPhotoErrorId] = useState<PhotoErrorId>();
  function setPhoto(next: Photo) {
    latestPhoto.current = next;
    setPhotoNow(next);
  }
  function setPhotoLost(lost: boolean) {
    latestLost.current = lost;
    setPhotoLostNow(lost);
  }

  const [refusal, setRefusal] = useState<{ count: number; purpose: Purpose }>({
    count: 0,
    purpose: 'save',
  });
  const [reviewed, setReviewed] = useState(false);
  /** How many times the person went on without the box: each one takes the focus to it. */
  const [unticked, setUnticked] = useState(0);
  /** Where the form takes the focus when it opens, instead of its title. */
  const [place, setPlace] = useState<FormPlace>();
  const [working, setWorking] = useState<Purpose>();
  const [failureId, setFailureId] = useState<MessageId>();
  // When a quota of a day has a place again, for the text that says it (ADR-0017).
  const [wait, setWait] = useState<WaitValues>();
  // Once done, nothing shows until the page of the recipe takes its place.
  const [done, setDone] = useState(false);
  // It stays once the person has something to save there, also if publishing it saved it meanwhile.
  const [canSave, setCanSave] = useState(recipe === undefined);
  // A ref, and not the state, so that two presses before React renders again save once.
  const busy = useRef(false);
  const onScreen = useOnScreen();
  const alias = useAlias(client, reportError, step === 'review');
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

  const isPublic = saved?.published === true;
  const purpose = refusal.purpose;
  const checked = checkDraft(draft, purpose, purpose === 'publish' || isPublic);
  const errors = refusal.count === 0 || checked.ok ? {} : checked.errors;
  /** Whether what a public recipe has now has to be reviewed again (D-ALLERGENCHECK). */
  const needsReview = isPublic && needsAllergenReview(saved.ingredients, draft.ingredients);

  // What the review does as it opens, when there is nothing to review in it, or not yet. The history of a
  // page that is loaded again still says that the form opened it.
  const [leaving, setLeaving] = useState(
    () => step === 'review' && (unsaved !== undefined || !canReview(history, recipe)),
  );
  if (leaving && step === 'form') setLeaving(false);
  const arrived = useRef(false);
  useEffect(() => {
    if (!leaving || arrived.current) return;
    arrived.current = true;
    if (unsaved !== undefined || (recipe !== undefined && reviewOrigin(history).form)) {
      screens.openForm();
    } else if (recipe === undefined) {
      screens.leaveTo(RECIPES_PATH);
    } else if (recipe.published) {
      screens.leaveTo(recipeHref(recipe.id));
    } else {
      setRefusal({ count: 1, purpose: 'publish' });
      screens.openForm();
    }
    // Only as it opens: from then on, what the person does decides.
  }, []);

  function keep() {
    keepUnsaved(accountId(), {
      key: unsavedKey,
      recipeId: lastSaved.current?.id ?? null,
      draft: latest.current,
      photoChosen: latestPhoto.current.kind === 'chosen' || latestLost.current,
    });
  }

  function change(next: RecipeDraft) {
    if (needsAllergenReview(latest.current.ingredients, next.ingredients)) setReviewed(false);
    latest.current = next;
    setDraft(next);
    keep();
  }

  /** The photo is not in the copy, but the copy says whether there was one. */
  function keepPhoto() {
    if (unsavedRecipes(accountId()).some(({ key }) => key === unsavedKey)) keep();
  }

  function choosePhoto(file: File) {
    // Some devices do not know the type of a file, and then the API decides.
    if (file.type !== '' && !PHOTO_TYPES.includes(file.type)) {
      setPhotoErrorId('receta.form.foto.error.formato');
      return;
    }
    if (file.size > MAX_PHOTO_BYTES) {
      setPhotoErrorId('receta.form.foto.error.tamano');
      return;
    }
    setPhotoErrorId(undefined);
    // What was said of the one that the person took out is not said of this one.
    const another = photo.kind === 'none' && removed.current;
    setPhoto({ kind: 'chosen', src: URL.createObjectURL(file), file });
    setPhotoLost(false);
    change(another ? { ...latest.current, photoAlt: '' } : latest.current);
  }

  function discard() {
    // What the API has now, also if it was saved here and only its photo failed.
    const now = lastSaved.current;
    const before = now === undefined ? emptyDraft() : draftOf(now);
    latest.current = before;
    setDraft(before);
    removed.current = false;
    setPhotoErrorId(undefined);
    setPhoto(sentPhoto.current ?? storedPhoto(now));
    setPhotoLost(false);
    setResumed(false);
    setReviewed(false);
    forgetUnsaved(accountId(), unsavedKey);
  }

  function fail(errorId: MessageId, retryAfter?: number) {
    setWait(waitValues(retryAfter));
    setFailureId(errorId);
  }

  /**
   * The recipe is no longer there. A new one that was already saved goes on as if it never was, so that
   * the next try creates it.
   */
  function lose(asked: Purpose) {
    if (onMissing !== undefined) {
      onMissing();
      return;
    }
    lastSaved.current = undefined;
    setSaved(undefined);
    sentPhoto.current = undefined;
    uncertain.current = false;
    keep();
    fail(asked === 'publish' ? 'receta.publicar.error' : 'comun.error_servidor');
  }

  /** Something is missing or wrong, which only the form can put right. */
  function refuse(asked: Purpose) {
    setRefusal(({ count }) => ({ count: count + 1, purpose: asked }));
    openForm(undefined);
  }

  function openForm(at: FormPlace | undefined) {
    setPlace(at);
    if (shown.current === 'review') screens.openForm();
  }

  function openReview() {
    setRefusal({ count: 0, purpose: 'save' });
    setPlace(undefined);
    setUnticked(0);
    if (shown.current === 'form') screens.openReview(unsavedKey);
  }

  /** The two buttons of the form that go on to the review. */
  function review(asked: Purpose) {
    if (busy.current) return;
    setFailureId(undefined);
    if (checkDraft(latest.current, asked, true).ok) openReview();
    else refuse(asked);
  }

  /** What is written now, with what a public recipe also needs if it is one or will be. */
  function check(asked: Purpose) {
    const whole = asked === 'publish' || lastSaved.current?.published === true;
    return checkDraft(latest.current, asked, whole);
  }

  /** Does what the button says, once at a time. */
  async function run(asked: Purpose) {
    if (busy.current) return;
    setFailureId(undefined);
    if (!check(asked).ok) {
      refuse(asked);
      return;
    }
    busy.current = true;
    setWorking(asked);
    const notice = await (asked === 'publish' ? publish() : save());
    busy.current = false;
    if (!onScreen.current) {
      announceRecipeChange();
      return;
    }
    setWorking(undefined);
    const id = lastSaved.current?.id;
    if (notice === undefined || id === undefined) return;
    handOverRecipe(notice);
    setDone(true);
    screens.leaveTo(recipeHref(id));
  }

  async function save(): Promise<RecipeNotice | undefined> {
    const before = lastSaved.current;
    if (uncertain.current && before !== undefined) {
      // Never says that it is private without knowing it.
      const withdrawn = await unpublishRecipe({ client }, before.id);
      if (withdrawn === 'missing') lose('save');
      if (withdrawn === 'failed') fail('receta.despublicar.error.duda');
      if (withdrawn !== 'done') return undefined;
      uncertain.current = false;
      know({ ...before, published: false });
    }
    return (await store('save')) ? 'saved' : undefined;
  }

  async function publish(): Promise<RecipeNotice | undefined> {
    if (canSaveNow()) setCanSave(true);
    const sent = latest.current;
    if (!(await store('publish'))) return undefined;
    const before = lastSaved.current as RecipeResponse;
    const outcome = await publishRecipe(
      { client, reportError },
      before.id,
      before.ingredients.map(({ name, note, addedAllergens }, index) => ({
        name,
        note,
        savedAllergens: addedAllergens,
        addedAllergens: [...(sent.ingredients[index]?.addedAllergens ?? addedAllergens)],
      })),
    );
    switch (outcome.kind) {
      case 'published':
        uncertain.current = false;
        know(outcome.recipe);
        // What the person wrote meanwhile was not reviewed: it waits as changes of the recipe.
        if (latest.current === sent) forgetUnsaved(accountId(), unsavedKey);
        return 'published';
      case 'missing':
        lose('publish');
        return undefined;
      case 'conflict':
        await reconsider('publish', true);
        return undefined;
      case 'unknown':
        uncertain.current = true;
        fail('receta.publicar.error.duda');
        return undefined;
      case 'failed':
        fail(outcome.errorId);
        return undefined;
    }
  }

  /** Whether something is not saved yet. */
  function canSaveNow(): boolean {
    const ready = checkDraft(latest.current);
    return (
      lastSaved.current === undefined ||
      !ready.ok ||
      photoWaits() ||
      !changesOnlyAllergens(lastSaved.current, ready.request) ||
      needsAllergenReview(lastSaved.current.ingredients, latest.current.ingredients)
    );
  }

  /** Whether the API does not have the photo yet, or has one that the person took out. */
  function photoWaits(): boolean {
    const now = latestPhoto.current;
    if (now.kind === 'chosen') return now !== sentPhoto.current;
    return now.kind === 'none' && (sentPhoto.current ?? lastSaved.current?.photo) != null;
  }

  /** Saves what is written and its photo, and says whether the API has both. */
  async function store(asked: Purpose): Promise<boolean> {
    let again = true;
    while (again) {
      const sent = latest.current;
      const before = lastSaved.current;
      const ready = check(asked);
      if (!ready.ok) {
        refuse(asked);
        return false;
      }
      const request = { ...ready.request, photoAlt: photoAltOf(ready.request) };
      // The publication takes the allergens with it, and refuses what another tab changed meanwhile.
      if (asked === 'publish' && before !== undefined && changesOnlyAllergens(before, request)) {
        break;
      }
      const outcome = await saveRecipe({ client, reportError }, before?.id, request, reviewed);
      if (outcome.kind === 'failed') {
        const ours = asked === 'publish' && outcome.errorId === 'comun.error_servidor';
        fail(ours ? 'receta.publicar.error' : outcome.errorId, outcome.retryAfter);
        return false;
      }
      if (outcome.kind === 'missing') {
        lose(asked);
        return false;
      }
      if (outcome.kind === 'conflict') {
        await reconsider(asked, false);
        return false;
      }
      know(outcome.recipe);
      // Only what the person reviewed is published. What they save is all that they have written.
      // In a public one, what still has to be reviewed waits as changes that are not saved.
      again =
        asked === 'save' &&
        latest.current !== sent &&
        !(
          outcome.recipe.published &&
          needsAllergenReview(outcome.recipe.ingredients, latest.current.ingredients)
        );
      // If it fails now, what is kept changes this recipe, and is not a new one.
      if (latest.current !== sent) keep();
      else forgetUnsaved(accountId(), unsavedKey);
    }
    // Also if the person left meanwhile: they asked for both to be saved.
    if (!photoWaits()) return true;
    const now = latestPhoto.current;
    const { id } = lastSaved.current as RecipeResponse;
    const refused = await savePhoto({ client }, id, now.kind === 'chosen' ? now.file : null);
    if (refused !== undefined) {
      refusePhoto(refused, asked);
      return false;
    }
    sentPhoto.current = now.kind === 'chosen' ? now : undefined;
    if (now.kind === 'none') know({ ...(lastSaved.current as RecipeResponse), photo: null });
    return true;
  }

  /** Nothing is said of a photo that the recipe will not have. */
  function photoAltOf({ photoAlt }: RecipeRequest): string {
    const none = latestPhoto.current.kind === 'none';
    return none && (removed.current || latestLost.current) ? '' : photoAlt;
  }

  function refusePhoto({ errorId, retryAfter }: PhotoRefusal, asked: Purpose) {
    setWait(waitValues(retryAfter));
    if (PHOTO_FAULTS.includes(errorId)) {
      setPhotoErrorId(errorId);
      if (asked === 'save') setFailureId('receta.form.foto.error.subir');
      openForm(shown.current === 'review' ? 'photo' : undefined);
    } else if (errorId === 'receta.form.foto.error.cuota') {
      // In the form it goes with the photo. The review has no photo to go with.
      const inForm = shown.current === 'form';
      if (inForm) setPhotoErrorId(errorId);
      setFailureId(inForm ? 'receta.form.foto.error.subir' : errorId);
    } else if (asked === 'save') {
      setFailureId(errorId);
    } else {
      setFailureId(
        errorId === 'receta.form.foto.error.subir'
          ? 'receta.publicar.error.foto'
          : 'receta.publicar.error',
      );
    }
  }

  /**
   * Another tab changed the recipe: it reads it again, and asks to review what it has now. With `adopt`,
   * what this one had was already saved, so what the other one saved takes its place.
   */
  async function reconsider(asked: Purpose, adopt: boolean) {
    const id = (lastSaved.current as RecipeResponse).id;
    const outcome = await loadRecipe({ client, reportError }, id);
    if (outcome.kind === 'missing') {
      lose(asked);
      return;
    }
    if (outcome.kind === 'failed') {
      fail(asked === 'publish' ? 'receta.publicar.error' : 'comun.error_servidor');
      return;
    }
    uncertain.current = false;
    know(outcome.recipe);
    if (adopt) change(withTold(outcome.recipe, latest.current));
    setReviewed(false);
    if (gapsOf(latest.current).length > 0) {
      refuse(asked);
      return;
    }
    openReview();
    fail('receta.revisar.cambiada');
  }

  /** The buttons of the review, which need the box when what they do lets anyone see the recipe. */
  function confirm(asked: Purpose) {
    if (busy.current) return;
    if (reviewed || (asked === 'save' && !isPublic)) {
      void run(asked);
      return;
    }
    setFailureId(undefined);
    setUnticked((count) => count + 1);
  }

  if (done || leaving) return null;
  if (step === 'review') {
    return (
      <RecipeReviewView
        ingredients={draft.ingredients}
        isPublic={isPublic}
        alias={alias}
        reviewed={reviewed}
        onReviewed={(now) => {
          setReviewed(now);
          setUnticked(0);
          if (failureId === 'receta.revisar.cambiada') setFailureId(undefined);
        }}
        unticked={unticked}
        onIngredients={() => {
          openForm('ingredients-title');
        }}
        onTell={(ingredient) => {
          setCanSave(true);
          change({
            ...latest.current,
            ingredients: latest.current.ingredients.map((line) =>
              line.key === ingredient.key ? ingredient : line,
            ),
          });
        }}
        working={working}
        failureId={failureId}
        waitValues={wait}
        saveId={
          recipe === undefined && !isPublic
            ? 'receta.form.guardar.privada'
            : isPublic || canSave || canSaveNow()
              ? 'receta.form.guardar'
              : undefined
        }
        onSave={() => {
          confirm('save');
        }}
        onPublish={() => {
          confirm('publish');
        }}
      />
    );
  }
  return (
    <RecipeFormView
      editing={recipe !== undefined}
      isPublic={isPublic}
      place={place}
      draft={draft}
      onChange={change}
      onDiscardChanges={resumed ? discard : undefined}
      photoSrc={photo.kind === 'none' ? null : photo.src}
      photoErrorId={photoErrorId}
      photoLost={photoLost}
      onChoosePhoto={choosePhoto}
      onRemovePhoto={() => {
        setPhotoErrorId(undefined);
        setPhoto({ kind: 'none' });
        removed.current = true;
        setPhotoLost(false);
        keepPhoto();
      }}
      onBrokenPhoto={() => {
        // The stored one only lost its link, and stays as it is.
        if (photo.kind !== 'chosen') return;
        setPhotoErrorId('receta.form.foto.error.abrir');
        setPhoto(removed.current ? { kind: 'none' } : storedPhoto(saved));
        keepPhoto();
      }}
      errors={errors}
      refusals={refusal.count}
      purpose={purpose}
      working={working !== undefined}
      failureId={failureId}
      waitValues={wait}
      search={search}
      needsReview={needsReview}
      onSave={() => {
        if (needsReview) {
          review('save');
          return;
        }
        // The errors that only stopped it from being public go.
        setRefusal(({ count }) => ({ count, purpose: 'save' }));
        void run('save');
      }}
      onReview={() => {
        review('publish');
      }}
    />
  );
}

/** Whether the review has something to show as it opens: a private recipe that lacks nothing. */
function canReview(history: unknown, recipe: RecipeResponse | undefined): boolean {
  return (
    recipe !== undefined &&
    !reviewOrigin(history).form &&
    !recipe.published &&
    gapsOf(draftOf(recipe)).length === 0
  );
}

/** The alias of the account, which goes with a public recipe, or nothing until it is known. */
function useAlias(
  client: ApiClient,
  reportError: ReportHandledError | undefined,
  asked: boolean,
): string | undefined {
  const [alias, setAlias] = useState<string>();
  const known = alias !== undefined;
  useEffect(() => {
    if (!asked || known) return undefined;
    let current = true;
    void loadAccount({ client, reportError }).then((outcome) => {
      if (current && outcome.ok) setAlias(outcome.account.alias);
    });
    return () => {
      current = false;
    };
  }, [client, reportError, asked, known]);
  return alias;
}
