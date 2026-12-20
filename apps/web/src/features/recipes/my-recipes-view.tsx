import { FormattedMessage, useIntl } from 'react-intl';
import { Link as RouteLink } from 'wouter';

import { ButtonLink } from '../../shared/ui/atoms/button-link/button-link';
import { Button } from '../../shared/ui/atoms/button/button';
import { RecipePhoto } from '../../shared/ui/atoms/recipe-photo/recipe-photo';
import { Status } from '../../shared/ui/molecules/status/status';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import styles from './my-recipes-view.module.css';
import { DifficultyFact, durationOf, Fact, Facts } from './recipe-facts';
import { FROM_RECIPES_STATE, NEW_RECIPE_PATH, recipeHref } from './recipe-routes';
import type { RecipeSummary } from './recipes';

interface MyRecipesViewProps {
  /** The recipes, the last one saved first; `undefined` while they arrive or when they did not. */
  recipes?: readonly RecipeSummary[] | undefined;
  /** They could not be read. */
  failed: boolean;
  onRetry: () => void;
  /** The title of the recipe that was just deleted, to say so. */
  deletedTitle?: string | undefined;
}

/**
 * «Mis recetas» (G2 § 16, rc1 and rc2): the recipes of whoever is signed in, which only they see. Each
 * one is a single link, as wide as its row. While they arrive it never says that there are none.
 */
export function MyRecipesView({ recipes, failed, onRetry, deletedTitle }: MyRecipesViewProps) {
  const empty = recipes?.length === 0;
  const waiting = recipes === undefined;
  return (
    <div className={styles.screen}>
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
        {empty && (
          <p className={styles.lead}>
            <FormattedMessage id="recetas.vacia" />
          </p>
        )}
        <ButtonLink
          href={NEW_RECIPE_PATH}
          labelId="recetas.nueva"
          icon="plus"
          size="detail"
          state={FROM_RECIPES_STATE}
        />
        {empty && (
          <p className={styles.note}>
            <FormattedMessage id="recetas.vacia.nota" />
          </p>
        )}
        <div className={waiting ? styles.message : undefined}>
          <Status tone={failed ? 'error' : 'info'}>
            {waiting && <FormattedMessage id={failed ? 'recetas.error' : 'recetas.cargando'} />}
          </Status>
        </div>
        {failed && <Button variant="secondary" labelId="comun.reintentar" onClick={onRetry} />}
      </div>
      {recipes !== undefined && recipes.length > 0 && (
        // A list without marks is no list for VoiceOver unless it says so.
        <ul role="list" className={styles.list}>
          {recipes.map((recipe) => (
            <li key={recipe.id}>
              <RecipeRow recipe={recipe} />
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function RecipeRow({ recipe }: { recipe: RecipeSummary }) {
  const intl = useIntl();
  const { id, title, totalMinutes, difficulty, hasSteps, photo } = recipe;
  return (
    <RouteLink href={recipeHref(id)} className={styles.row}>
      <RecipePhoto src={photo} alt="" size="thumb" />
      <span className={styles.about}>
        <span className={styles.name}>{title}</span>
        <Facts>
          {totalMinutes !== null && <Fact icon="tiempo">{durationOf(intl, totalMinutes)}</Fact>}
          {difficulty !== null && <DifficultyFact level={difficulty} />}
          {!hasSteps && (
            <Fact icon="pencil">
              <FormattedMessage id="recetas.sin_pasos" />
            </Fact>
          )}
        </Facts>
      </span>
    </RouteLink>
  );
}
