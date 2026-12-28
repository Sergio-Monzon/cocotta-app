import { useRef } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link as RouteLink } from 'wouter';

import { ButtonLink } from '../../shared/ui/atoms/button-link/button-link';
import { Button } from '../../shared/ui/atoms/button/button';
import { RecipePhoto } from '../../shared/ui/atoms/recipe-photo/recipe-photo';
import { Status } from '../../shared/ui/molecules/status/status';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { keepListPlace } from './list-place';
import { useLostPhoto } from './lost-photo';
import { MorePagesView, useNewRecipeFocus } from './more-pages-view';
import moreStyles from './more-pages-view.module.css';
import styles from './my-recipes-view.module.css';
import { DifficultyFact, durationOf, Fact, Facts } from './recipe-facts';
import {
  editRecipeHref,
  FROM_COOKBOOK_STATE,
  FROM_RECIPES_STATE,
  NEW_RECIPE_PATH,
  recipeHref,
  resumeState,
} from './recipe-routes';
import type { RecipeSummary } from './recipes';
import type { UnsavedRecipe } from './unsaved-recipes';
import { useListReturn } from './use-list-return';
import type { MorePages } from './use-pages';

interface MyRecipesViewProps {
  /** The ones that have arrived, the last one saved first; `undefined` before the first page. */
  recipes?: readonly RecipeSummary[] | undefined;
  /** What the next page is doing, or the first one before it arrives. */
  more: MorePages;
  /** The title of the recipe that was just deleted, to say so. */
  deletedTitle?: string | undefined;
  /** A recipe that the person was writing in this browser and did not save (rc3). */
  unsaved?: UnsavedRecipe | undefined;
  onDiscard: () => void;
}

/**
 * «Mis recetas» (G2 § 16, rc1 and rc2): the recipes of whoever is signed in, with a mark on the ones that
 * anyone can see. Each one is a single link, as wide as its row. While they arrive it never says that there are none.
 */
export function MyRecipesView({
  recipes,
  more,
  deletedTitle,
  unsaved,
  onDiscard,
}: MyRecipesViewProps) {
  const screen = useRef<HTMLDivElement>(null);
  const empty = recipes?.length === 0;
  const waiting = recipes === undefined;
  const failed = waiting && more.status === 'failed';
  return (
    <div ref={screen} className={styles.screen}>
      <div className={styles.intro}>
        <ScreenTitle>
          <FormattedMessage id="recetas.titulo" />
        </ScreenTitle>
        {/* Its live region is on the page before the message goes in, so that it is announced. */}
        <div className={deletedTitle === undefined ? undefined : styles.message}>
          <Status tone="success">
            {deletedTitle !== undefined && (
              <FormattedMessage id="receta.borrada" values={{ titulo: deletedTitle }} />
            )}
          </Status>
        </div>
        {unsaved !== undefined && (
          <Unsaved
            recipe={unsaved}
            onDiscard={() => {
              // Its buttons go away with it, and the title is what always stays.
              screen.current?.querySelector('h1')?.focus();
              onDiscard();
            }}
          />
        )}
        {empty && unsaved === undefined && (
          <p className={styles.lead}>
            <FormattedMessage id="recetas.vacia" />
          </p>
        )}
        <ButtonLink
          href={NEW_RECIPE_PATH}
          labelId="recetas.nueva"
          icon="plus"
          variant={unsaved === undefined ? 'primary' : 'secondary'}
          size={unsaved === undefined ? 'detail' : 'min'}
          state={FROM_RECIPES_STATE}
        />
        <div className={waiting ? styles.message : undefined}>
          <Status tone={failed ? 'error' : 'info'}>
            {waiting && <FormattedMessage id={failed ? 'recetas.error' : 'recetas.cargando'} />}
          </Status>
        </div>
        {failed && <Button variant="secondary" labelId="comun.reintentar" onClick={more.onRetry} />}
      </div>
      {recipes !== undefined && recipes.length > 0 && (
        <div className={moreStyles.pages}>
          <Rows recipes={recipes} />
          <MorePagesView more={more} />
        </div>
      )}
    </div>
  );
}

/** What the person was writing, to go on with it or to throw it away (D-FORMRECOVERY, rc3). */
function Unsaved({ recipe, onDiscard }: { recipe: UnsavedRecipe; onDiscard: () => void }) {
  const titulo = recipe.draft.title.trim();
  const isNew = recipe.recipeId === null;
  return (
    <>
      <div className={styles.message}>
        <Status tone="info">
          {titulo === '' ? (
            <FormattedMessage
              id={isNew ? 'receta.recuperar.sin_titulo' : 'receta.recuperar.cambios.sin_titulo'}
            />
          ) : (
            <FormattedMessage
              id={isNew ? 'receta.recuperar' : 'receta.recuperar.cambios'}
              values={{ titulo }}
            />
          )}
        </Status>
      </div>
      <div className={styles.choices}>
        <ButtonLink
          href={recipe.recipeId === null ? NEW_RECIPE_PATH : editRecipeHref(recipe.recipeId)}
          labelId="receta.recuperar.seguir"
          state={resumeState(recipe.key)}
        />
        <Button
          variant="neutral"
          labelId={isNew ? 'receta.recuperar.descartar' : 'receta.form.recuperada.descartar'}
          onClick={onDiscard}
        />
      </div>
    </>
  );
}

/** Whoever comes back from one of them finds the focus on it, as in the public lists. */
function Rows({ recipes }: { recipes: readonly RecipeSummary[] }) {
  const rows = useRef<HTMLUListElement>(null);
  useListReturn(rows);
  useNewRecipeFocus(rows, recipes.length);
  return (
    // A list without marks is no list for VoiceOver unless it says so.
    <ul ref={rows} role="list" className={styles.list}>
      {recipes.map((recipe) => (
        <li key={recipe.id}>
          <RecipeRow
            recipe={recipe}
            onOpen={() => {
              keepListPlace({ opened: recipe.id, shown: recipes.length });
            }}
          />
        </li>
      ))}
    </ul>
  );
}

interface RecipeRowProps {
  recipe: RecipeSummary;
  /** It is about to open here, and not in another tab. */
  onOpen: () => void;
}

function RecipeRow({ recipe, onOpen }: RecipeRowProps) {
  const intl = useIntl();
  const { id, title, totalMinutes, difficulty, hasSteps, photo, published } = recipe;
  const { lost, onBroken } = useLostPhoto(photo);
  return (
    <RouteLink
      href={recipeHref(id)}
      state={FROM_COOKBOOK_STATE}
      onClick={onOpen}
      className={styles.row}
    >
      <RecipePhoto src={photo} recipeId={id} alt="" size="thumb" onBroken={onBroken} />
      <span className={styles.about}>
        <span className={styles.name}>
          {title}
          {lost && (
            <span className={styles.heard}>
              <FormattedMessage id="receta.foto.error" />
            </span>
          )}
        </span>
        <Facts>
          {totalMinutes !== null && <Fact icon="tiempo">{durationOf(intl, totalMinutes)}</Fact>}
          {difficulty !== null && <DifficultyFact level={difficulty} />}
          {!hasSteps && (
            <Fact icon="pencil">
              <FormattedMessage id="recetas.sin_pasos" />
            </Fact>
          )}
          {published && (
            <Fact icon="globe">
              <FormattedMessage id="recetas.publica" />
            </Fact>
          )}
        </Facts>
      </span>
    </RouteLink>
  );
}
