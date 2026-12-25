import { useRef } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link as RouteLink, useRoute } from 'wouter';

import { AllergenTag } from '../../shared/ui/atoms/allergen-tag/allergen-tag';
import { RecipePhoto } from '../../shared/ui/atoms/recipe-photo/recipe-photo';
import { keepListPlace } from './list-place';
import { useLostPhoto } from './lost-photo';
import { useNewRecipeFocus } from './more-pages-view';
import styles from './recipe-card.module.css';
import { DifficultyFact, durationOf, Fact, Facts } from './recipe-facts';
import { FROM_CARD_STATE, FROM_SEARCH_STATE, recipeHref, SEARCH_PATH } from './recipe-routes';
import type { PublicRecipeSummary } from './recipes';
import { useListReturn } from './use-list-return';

interface RecipeCardsProps {
  recipes: readonly PublicRecipeSummary[];
  /** Whether each one says who published it, which on a profile is already said. */
  byline: boolean;
}

/**
 * The cards of public recipes, one a row, so that all their allergens fit (h1 and u1 of M4;
 * D-CARDALLERGENS). Whoever comes back from one of them finds the focus on it, which also brings it on
 * screen.
 */
export function RecipeCards({ recipes, byline }: RecipeCardsProps) {
  const cards = useRef<HTMLUListElement>(null);
  useListReturn(cards);
  useNewRecipeFocus(cards, recipes.length);
  return (
    // A list without marks is no list for VoiceOver unless it says so.
    <ul ref={cards} role="list" className={styles.cards}>
      {recipes.map((recipe) => (
        <li key={recipe.id}>
          <RecipeCard
            recipe={recipe}
            byline={byline}
            onOpen={() => {
              keepListPlace({ opened: recipe.id, shown: recipes.length });
            }}
          />
        </li>
      ))}
    </ul>
  );
}

interface RecipeCardProps {
  recipe: PublicRecipeSummary;
  byline: boolean;
  /** It is about to open here, and not in another tab. */
  onOpen: () => void;
}

/**
 * A public recipe as one link, wherever it is pressed. Its name is what it holds, so that it has all that
 * is seen (WCAG 2.5.3), with the title first.
 */
function RecipeCard({ recipe, byline, onOpen }: RecipeCardProps) {
  const [fromSearch] = useRoute(SEARCH_PATH);
  const intl = useIntl();
  const { id, title, alias, photo, totalMinutes, difficulty } = recipe;
  const { lost, onBroken } = useLostPhoto(photo);
  return (
    <RouteLink
      href={recipeHref(id)}
      state={fromSearch ? FROM_SEARCH_STATE : FROM_CARD_STATE}
      onClick={onOpen}
      className={styles.card}
    >
      <span className={styles.recipe}>
        <RecipePhoto src={photo} recipeId={id} alt="" size="thumb" onBroken={onBroken} />
        <span className={styles.text}>
          <span className={styles.title}>{title}</span>
          {lost && (
            <span className={styles.heard}>
              <FormattedMessage id="receta.foto.error" />
            </span>
          )}
          {byline && (
            <Facts>
              <span>
                {alias === null ? (
                  <FormattedMessage id="receta.autor.eliminado" />
                ) : (
                  <FormattedMessage id="perfil.alias" values={{ alias }} />
                )}
              </span>
            </Facts>
          )}
          <Facts>
            {totalMinutes !== null && <Fact icon="tiempo">{durationOf(intl, totalMinutes)}</Fact>}
            {difficulty !== null && <DifficultyFact level={difficulty} />}
          </Facts>
        </span>
      </span>
      <CardAllergens recipe={recipe} />
    </RouteLink>
  );
}

/**
 * What a list says of the allergens of a recipe (D-CARDALLERGENS): all that it declares, by name and never
 * cut short, and that there can be more, or that nobody knows, while Cocotta does not know some
 * ingredient. How many, its page says. Without either there is nothing to say: that none is declared is
 * said by the recipe, with what it means.
 */
export function CardAllergens({
  recipe: { allergens, unknownIngredients },
}: {
  recipe: Pick<PublicRecipeSummary, 'allergens' | 'unknownIngredients'>;
}) {
  const doubts = unknownIngredients > 0;
  if (allergens.status === 'declared') {
    return <AllergenTag plain kind="contains" allergens={allergens.allergens} more={doubts} />;
  }
  return doubts ? <AllergenTag plain kind="unknown" /> : null;
}
