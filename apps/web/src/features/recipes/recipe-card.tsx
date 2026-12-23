import { useId, useRef, useState, type ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { Link as RouteLink } from 'wouter';

import { AllergenTag } from '../../shared/ui/atoms/allergen-tag/allergen-tag';
import { Icon } from '../../shared/ui/atoms/icon/icon';
import { RecipePhoto } from '../../shared/ui/atoms/recipe-photo/recipe-photo';
import { useCaptionBelow } from './caption-place';
import styles from './recipe-card.module.css';
import { DifficultyFact, durationOf, Fact, Facts } from './recipe-facts';
import { FROM_CARD_STATE, recipeHref } from './recipe-routes';
import type { PublicRecipeSummary } from './recipes';

interface RecipeCardsProps {
  recipes: readonly PublicRecipeSummary[];
  /** Whether each one says who published it, which on a profile is already said. */
  byline: boolean;
}

/** The cards of public recipes, in two columns while they fit (h1 and u1 of M4; G1 § 7.2, R-1). */
export function RecipeCards({ recipes, byline }: RecipeCardsProps) {
  return (
    <div className={styles.area}>
      {/* A list without marks is no list for VoiceOver unless it says so. */}
      <ul role="list" className={styles.cards}>
        {recipes.map((recipe) => (
          <li key={recipe.id}>
            <RecipeCard recipe={recipe} byline={byline} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * A public recipe as one link, wherever it is pressed. Its name goes in the order that makes sense to
 * hear, the title first, whatever the photo is.
 */
function RecipeCard({ recipe, byline }: { recipe: PublicRecipeSummary; byline: boolean }) {
  const intl = useIntl();
  const id = useId();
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
  const name = (
    <span id={`${id}-title`} className={styles.title}>
      {title}
    </span>
  );
  return (
    <RouteLink
      href={recipeHref(recipe.id)}
      state={FROM_CARD_STATE}
      className={styles.card}
      aria-labelledby={['title', 'author', 'facts', 'allergens', 'doubt']
        .map((part) => `${id}-${part}`)
        .join(' ')}
    >
      {photo === null ? (
        <span className={styles.place}>
          {name}
          <span id={`${id}-author`} className={styles.caption}>
            {author}
          </span>
        </span>
      ) : (
        <CaptionedPhoto
          src={photo}
          caption={author}
          captionId={`${id}-author`}
          onBroken={() => {
            setBroken(photo);
          }}
        />
      )}
      <span className={styles.body}>
        {photo !== null && name}
        <span id={`${id}-facts`}>
          <Facts>
            {totalMinutes !== null && <Fact icon="tiempo">{durationOf(intl, totalMinutes)}</Fact>}
            {difficulty !== null && <DifficultyFact level={difficulty} />}
          </Facts>
        </span>
        <span className={styles.allergens}>
          <CardAllergens recipe={recipe} id={id} />
        </span>
      </span>
    </RouteLink>
  );
}

interface CaptionedPhotoProps {
  src: string;
  caption: ReactNode;
  captionId: string;
  onBroken: () => void;
}

/** The photo with its author over it or, when it would not be read there, under it (G1 § 7). */
function CaptionedPhoto({ src, caption, captionId, onBroken }: CaptionedPhotoProps) {
  const frame = useRef<HTMLSpanElement>(null);
  const copy = useRef<HTMLSpanElement>(null);
  const below = useCaptionBelow(frame, copy);
  return (
    <span className={styles.photo}>
      <span ref={frame} className={styles.frame}>
        <RecipePhoto src={src} alt="" size="card" onBroken={onBroken} />
        <span
          ref={copy}
          aria-hidden="true"
          className={[styles.caption, styles.over, styles.copy].join(' ')}
        >
          {caption}
        </span>
      </span>
      <span
        id={captionId}
        className={[styles.caption, below ? styles.below : styles.over].join(' ')}
      >
        {caption}
      </span>
    </span>
  );
}

/**
 * What a card says of the allergens (h4 of M4): what the recipe declares, and that there can be more, or
 * that nobody knows, while Cocotta does not know some ingredient. Never that it has none.
 */
function CardAllergens({ recipe, id }: { recipe: PublicRecipeSummary; id: string }) {
  const { allergens, unknownIngredients: n } = recipe;
  return (
    <>
      <span id={`${id}-allergens`} className={styles.tag}>
        {allergens.status === 'declared' ? (
          <AllergenTag kind="contains" allergens={allergens.allergens} more={n > 0} />
        ) : n > 0 ? (
          <AllergenTag kind="unknown" />
        ) : (
          <AllergenTag kind="none" brief />
        )}
      </span>
      {n > 0 && (
        <span id={`${id}-doubt`} className={styles.doubt}>
          <Icon name="triangle-alert" />
          <span>
            <FormattedMessage id="receta.tarjeta.desconocidos" values={{ n }} />
          </span>
        </span>
      )}
    </>
  );
}
