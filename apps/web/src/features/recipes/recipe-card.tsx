import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link as RouteLink } from 'wouter';

import { AllergenTag } from '../../shared/ui/atoms/allergen-tag/allergen-tag';
import { Icon } from '../../shared/ui/atoms/icon/icon';
import { RecipePhoto } from '../../shared/ui/atoms/recipe-photo/recipe-photo';
import { useCaptionBelow } from './caption-place';
import { forgetListPlace, keepListPlace, listPlace } from './list-place';
import styles from './recipe-card.module.css';
import { DifficultyFact, durationOf, Fact, Facts } from './recipe-facts';
import { FROM_CARD_STATE, recipeHref } from './recipe-routes';
import type { PublicRecipeSummary } from './recipes';

interface RecipeCardsProps {
  recipes: readonly PublicRecipeSummary[];
  /** Whether each one says who published it, which on a profile is already said. */
  byline: boolean;
}

/**
 * The cards of public recipes, in two columns while they fit (h1 and u1 of M4; G1 § 7.2, R-1). Whoever
 * comes back from one of them finds the focus on it, which also brings it on screen.
 */
export function RecipeCards({ recipes, byline }: RecipeCardsProps) {
  const cards = useRef<HTMLUListElement>(null);
  // Not only when it mounts: coming back before the screen of the recipe has loaded, React only shows the
  // list again, which it had hidden, and runs this effect once more.
  useLayoutEffect(() => {
    const opened = listPlace()?.opened;
    if (opened === undefined) return;
    const card = [...(cards.current?.querySelectorAll('a') ?? [])].find(
      (link) => link.getAttribute('href') === recipeHref(opened),
    );
    // It may be of the other block of the home page.
    if (card === undefined) return;
    forgetListPlace();
    // Only from where a change of screen leaves it, never from where the person took it.
    const { activeElement } = document;
    if (activeElement !== document.body && activeElement?.tagName !== 'H1') return;
    card.focus();
  }, []);
  return (
    <div className={styles.area}>
      {/* A list without marks is no list for VoiceOver unless it says so. */}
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
    </div>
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
 * is seen (WCAG 2.5.3), with the title first: the author over a photo is only seen there, and heard
 * after the title.
 */
function RecipeCard({ recipe, byline, onOpen }: RecipeCardProps) {
  const intl = useIntl();
  // By its address, so that a new link is tried again. One that expired leaves the title in its place.
  const [broken, setBroken] = useState<string>();
  const { title, alias, totalMinutes, difficulty } = recipe;
  const photo = recipe.photo === broken ? null : recipe.photo;
  const author = byline && (
    <>
      <Icon name="user" />
      <span>
        {alias === null ? (
          <FormattedMessage id="receta.autor.eliminado" />
        ) : (
          <FormattedMessage id="perfil.alias" values={{ alias }} />
        )}
      </span>
    </>
  );
  const name = <span className={styles.title}>{title}</span>;
  return (
    <RouteLink
      href={recipeHref(recipe.id)}
      state={FROM_CARD_STATE}
      onClick={onOpen}
      className={styles.card}
    >
      {photo === null ? (
        <span className={styles.place}>
          {name}
          <span className={styles.caption}>{author}</span>
        </span>
      ) : (
        <CaptionedPhoto
          src={photo}
          caption={author}
          onBroken={() => {
            setBroken(photo);
          }}
        />
      )}
      <span className={styles.body}>
        {photo !== null && (
          <span>
            {name}
            <span className={styles.heard}>{author}</span>
          </span>
        )}
        <Facts>
          {totalMinutes !== null && <Fact icon="tiempo">{durationOf(intl, totalMinutes)}</Fact>}
          {difficulty !== null && <DifficultyFact level={difficulty} />}
        </Facts>
        <span className={styles.allergens}>
          <CardAllergens recipe={recipe} />
        </span>
      </span>
    </RouteLink>
  );
}

interface CaptionedPhotoProps {
  src: string;
  caption: ReactNode;
  onBroken: () => void;
}

/** The photo with its author over it or, when it would not be read there, under it (G1 § 7). */
function CaptionedPhoto({ src, caption, onBroken }: CaptionedPhotoProps) {
  const frame = useRef<HTMLSpanElement>(null);
  const copy = useRef<HTMLSpanElement>(null);
  const below = useCaptionBelow(frame, copy);
  return (
    <span aria-hidden="true" className={styles.photo}>
      <span ref={frame} className={styles.frame}>
        <RecipePhoto src={src} alt="" size="card" onBroken={onBroken} />
        <span ref={copy} className={[styles.caption, styles.over, styles.copy].join(' ')}>
          {caption}
        </span>
      </span>
      <span className={[styles.caption, below ? styles.below : styles.over].join(' ')}>
        {caption}
      </span>
    </span>
  );
}

/**
 * What a card says of the allergens (h4 of M4): what the recipe declares, and that there can be more, or
 * that nobody knows, while Cocotta does not know some ingredient. Never that it has none.
 */
function CardAllergens({ recipe }: { recipe: PublicRecipeSummary }) {
  const { allergens, unknownIngredients: n } = recipe;
  return (
    <>
      <span className={styles.tag}>
        {allergens.status === 'declared' ? (
          <AllergenTag kind="contains" allergens={allergens.allergens} more={n > 0} />
        ) : n > 0 ? (
          <AllergenTag kind="unknown" />
        ) : (
          <AllergenTag kind="none" brief />
        )}
      </span>
      {n > 0 && (
        <span className={styles.doubt}>
          <Icon name="triangle-alert" />
          <span>
            <FormattedMessage id="receta.tarjeta.desconocidos" values={{ n }} />
          </span>
        </span>
      )}
    </>
  );
}
