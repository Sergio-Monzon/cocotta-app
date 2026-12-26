import type { CollectionResponse } from '@cocotta/contracts';
import { useId, useLayoutEffect, useRef, useState } from 'react';
import { FormattedMessage } from 'react-intl';
import { Link as RouteLink } from 'wouter';

import { ButtonLink } from '../../shared/ui/atoms/button-link/button-link';
import { LinkButton } from '../../shared/ui/atoms/link-button/link-button';
import { RecipePhoto } from '../../shared/ui/atoms/recipe-photo/recipe-photo';
import { Dialog } from '../../shared/ui/molecules/dialog/dialog';
import { Status } from '../../shared/ui/molecules/status/status';
import { RetryButton } from '../../shared/ui/screen/retry-button';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { keepListPlace } from '../recipes/list-place';
import { useLostPhoto } from '../recipes/lost-photo';
import { MorePagesView, useNewRecipeFocus } from '../recipes/more-pages-view';
import moreStyles from '../recipes/more-pages-view.module.css';
import { CardAllergens } from '../recipes/recipe-card';
import { Facts } from '../recipes/recipe-facts';
import { FROM_COOKBOOK_STATE, recipeHref } from '../recipes/recipe-routes';
import { useListReturn } from '../recipes/use-list-return';
import type { MorePages } from '../recipes/use-pages';
import { CHECK_COLLECTION_STATE, signInHref } from '../sign-in/return-path';
import { editCollectionHref, FROM_COLLECTION_STATE } from './collection-routes';
import { WhoSeesIt } from './collection-row';
import styles from './collections.module.css';

type Entry = CollectionResponse['recipes'][number];

/** What was done with a recipe since the page arrived. */
export interface RecipeMark {
  /** It is no longer in the collection. */
  readonly out: boolean;
  /** The last thing that was asked for, taking it out or putting it back, was not done. */
  readonly failed: boolean;
}

interface CollectionViewProps {
  /** With the recipes of every page that has arrived. */
  collection: Omit<CollectionResponse, 'recipes' | 'next'> & { recipes: readonly Entry[] };
  /** What the next page of them is doing. */
  more: MorePages;
  /** It has just been changed, to say so. */
  saved: boolean;
  /** By the id of each recipe that was taken out or put back. */
  marks?: Readonly<Record<string, RecipeMark>>;
  /** Takes a recipe out. */
  onRemove: (recipeId: string) => void;
  /** Puts it back. */
  onUndo: (recipeId: string) => void;
}

/** A collection for its owner (c7 and c7b of M4): what it is, and its recipes, the last one saved first. */
export function CollectionView({
  collection,
  more,
  saved,
  marks = {},
  onRemove,
  onUndo,
}: CollectionViewProps) {
  const { id, name, description, recipes, recipeCount } = collection;
  const count = recipeCount - Object.values(marks).filter(({ out }) => out).length;
  return (
    <div className={styles.screen}>
      <div className={styles.group}>
        <ScreenTitle>{name}</ScreenTitle>
        {/* Its live region is on the page before the message goes in, so that it is announced. */}
        <div className={saved ? undefined : styles.silent}>
          <Status tone="success">{saved && <FormattedMessage id="coleccion.guardada" />}</Status>
        </div>
        {description !== '' && <p className={styles.description}>{description}</p>}
        <Facts>
          {/* An empty one says so below. */}
          {recipes.length > 0 && (
            <span>
              <FormattedMessage id="coleccion.cuantas" values={{ n: count }} />
            </span>
          )}
          <WhoSeesIt isPublic={collection.public} />
        </Facts>
        <ButtonLink
          href={editCollectionHref(id)}
          labelId="coleccion.editar"
          variant="secondary"
          state={FROM_COLLECTION_STATE}
        />
      </div>
      {recipes.length === 0 ? (
        <div className={styles.empty}>
          <h2 className={styles.heading}>
            <FormattedMessage id="coleccion.vacia.titulo" />
          </h2>
          <p className={styles.lead}>
            <FormattedMessage id="coleccion.vacia.texto" />
          </p>
          <ButtonLink href="/" labelId="coleccion.vacia.accion" />
        </div>
      ) : (
        <div className={moreStyles.pages}>
          <Recipes
            name={name}
            recipes={recipes}
            marks={marks}
            onRemove={onRemove}
            onUndo={onUndo}
          />
          <MorePagesView more={more} />
        </div>
      )}
    </div>
  );
}

type RecipesProps = Required<Pick<CollectionViewProps, 'marks' | 'onRemove' | 'onUndo'>> & {
  name: string;
  recipes: readonly Entry[];
};

/**
 * The recipes. One that is taken out leaves its place to what was done and «Deshacer», so that no other
 * row moves under the finger. One that is no longer there cannot be put back, so it asks first
 * (WCAG 3.3.4).
 */
function Recipes({ name, recipes, marks, onRemove, onUndo }: RecipesProps) {
  const area = useRef<HTMLUListElement>(null);
  useListReturn(area);
  useNewRecipeFocus(area, recipes.length);
  const [asking, setAsking] = useState<string>();
  // The row whose button was pressed. That button goes away, and the focus goes to the one that takes its
  // place or, without one, to the row, which says what was done.
  const pressed = useRef<number>(undefined);
  useLayoutEffect(() => {
    // Unless it is still there, or the person took the focus somewhere else meanwhile.
    if (pressed.current === undefined || document.activeElement !== document.body) return;
    const row = area.current?.children[pressed.current] as HTMLElement;
    (row.querySelector('button') ?? row).focus();
  }, [marks]);

  return (
    <>
      {/* A list without marks is no list for VoiceOver unless it says so. */}
      <ul ref={area} role="list" aria-label={name} className={styles.list}>
        {recipes.map(({ id, recipe }, at) => {
          const { out, failed } = marks[id] ?? { out: false, failed: false };
          const act = (then: () => void) => () => {
            pressed.current = at;
            then();
          };
          return (
            <li key={id} tabIndex={-1} className={styles.recipe}>
              {!out && (
                <>
                  {recipe === null ? (
                    <GoneRecipe />
                  ) : (
                    <CollectedRecipe
                      id={id}
                      recipe={recipe}
                      onOpen={() => {
                        keepListPlace({ opened: id, shown: recipes.length });
                      }}
                    />
                  )}
                  {/* Heard with its recipe, before «Quitar», and seen under both, with room for all. */}
                  {recipe !== null && (
                    <div className={styles.allergens}>
                      <CardAllergens recipe={recipe} />
                    </div>
                  )}
                  <LinkButton
                    key="remove"
                    labelId="coleccion.quitar"
                    {...(recipe === null
                      ? { nameId: 'coleccion.a11y.quitar.no_disponible' as const }
                      : {
                          nameId: 'coleccion.a11y.quitar' as const,
                          values: { titulo: recipe.title },
                        })}
                    onClick={act(() => {
                      if (recipe === null) setAsking(id);
                      else onRemove(id);
                    })}
                  />
                </>
              )}
              {/* Always in the row, so that its live regions are there before the message. */}
              <div
                className={[styles.said, failed && !out && styles.failed].filter(Boolean).join(' ')}
              >
                <Status tone={failed ? 'error' : 'success'}>
                  {rowMessage({ out, failed }, recipe?.title)}
                </Status>
              </div>
              {out && recipe !== null && (
                <LinkButton
                  key="undo"
                  // The same button, so that it keeps the focus. After a failure nothing was undone.
                  labelId={failed ? 'comun.reintentar' : 'coleccion.quitar.deshacer'}
                  nameId={
                    failed ? 'coleccion.a11y.quitar.reintentar' : 'coleccion.a11y.quitar.deshacer'
                  }
                  values={{ titulo: recipe.title }}
                  onClick={act(() => {
                    onUndo(id);
                  })}
                />
              )}
            </li>
          );
        })}
      </ul>
      <Dialog
        open={asking !== undefined}
        titleId="coleccion.quitar.no_disponible.titulo"
        cancelId="receta.borrar.conservar"
        onCancel={() => {
          setAsking(undefined);
        }}
        confirmId="coleccion.quitar"
        confirmVariant="serious"
        onConfirm={() => {
          setAsking(undefined);
          if (asking !== undefined) onRemove(asking);
        }}
        stacked
      >
        <FormattedMessage id="coleccion.quitar.no_disponible.texto" />
      </Dialog>
    </>
  );
}

/** What a row says of what was asked for, or nothing. */
function rowMessage({ out, failed }: RecipeMark, title: string | undefined) {
  if (failed) {
    return out ? (
      <FormattedMessage id="coleccion.quitar.deshacer.error" values={{ titulo: title }} />
    ) : (
      <FormattedMessage id="coleccion.quitar.error" />
    );
  }
  if (!out) return null;
  return title === undefined ? (
    <FormattedMessage id="coleccion.quitar.hecho.no_disponible" />
  ) : (
    <FormattedMessage id="coleccion.quitar.hecho" values={{ titulo: title }} />
  );
}

interface CollectedRecipeProps {
  id: string;
  recipe: NonNullable<Entry['recipe']>;
  /** It is about to open here, and not in another tab. */
  onOpen: () => void;
}

function CollectedRecipe({ id, recipe, onOpen }: CollectedRecipeProps) {
  const { title, alias, photo, own, published } = recipe;
  const { lost, onBroken } = useLostPhoto(photo);
  const lostId = useId();
  return (
    <div className={styles.about}>
      <RecipePhoto src={photo} recipeId={id} alt="" size="thumb" onBroken={onBroken} />
      <div className={styles.text}>
        <RouteLink
          href={recipeHref(id)}
          state={FROM_COOKBOOK_STATE}
          onClick={onOpen}
          className={styles.title}
          aria-describedby={lost ? lostId : undefined}
        >
          {title}
        </RouteLink>
        {lost && (
          <span id={lostId} className={styles.heard}>
            <FormattedMessage id="receta.foto.error" />
          </span>
        )}
        <Facts>
          <span>
            {own ? (
              <FormattedMessage
                id="coleccion.autoria"
                values={{ publica: published ? 'si' : 'no' }}
              />
            ) : alias === null ? (
              <FormattedMessage id="receta.autor.eliminado" />
            ) : (
              <FormattedMessage id="perfil.alias" values={{ alias }} />
            )}
          </span>
        </Facts>
      </div>
    </div>
  );
}

/** One that was deleted or that its author made private: nobody says which (ADR-0019). */
function GoneRecipe() {
  return (
    <div className={styles.about}>
      <span className={styles.gone} />
      <div className={styles.text}>
        <span className={styles.goneTitle}>
          <FormattedMessage id="receta.no_disponible.titulo" />
        </span>
        <Facts>
          <span>
            <FormattedMessage id="receta.no_disponible.texto" />
          </span>
        </Facts>
      </div>
    </div>
  );
}

interface CollectionWaitingViewProps {
  status: 'loading' | 'retrying' | 'failed';
  onRetry: () => void;
}

/** While a collection arrives, or when it could not: only its live region, so that it is announced. */
export function CollectionWaitingView({ status, onRetry }: CollectionWaitingViewProps) {
  const failed = status === 'failed';
  return (
    <div className={styles.screen}>
      <Status tone={failed ? 'error' : 'info'}>
        <FormattedMessage id={failed ? 'coleccion.error' : 'coleccion.cargando'} />
      </Status>
      {status !== 'loading' && <RetryButton inactive={!failed} onClick={onRetry} />}
    </div>
  );
}

/**
 * What takes the place of a collection that is not there (c12 of M4). One that never was, a deleted one
 * and a private one of someone else say the same, so that nobody learns which of the three it is
 * (ADR-0019). Without a session it may be the person's own, so with `signInFor`, the address to come back
 * to, it offers signing in first, as a recipe does.
 */
export function CollectionUnavailableView({ signInFor }: { signInFor?: string | undefined }) {
  return (
    <div className={styles.screen}>
      <div className={styles.group}>
        <ScreenTitle>
          <FormattedMessage id="coleccion.no_disponible.titulo" />
        </ScreenTitle>
        <p className={styles.lead}>
          <FormattedMessage
            id={
              signInFor === undefined
                ? 'receta.no_disponible.texto'
                : 'receta.no_disponible.texto.sin_sesion'
            }
          />
        </p>
        {signInFor !== undefined && (
          <ButtonLink
            href={signInHref(signInFor)}
            labelId="sesion.iniciar.boton"
            size="detail"
            state={CHECK_COLLECTION_STATE}
          />
        )}
        <ButtonLink
          href="/"
          labelId="receta.no_disponible.accion"
          variant={signInFor === undefined ? 'primary' : 'secondary'}
          size="detail"
        />
      </div>
    </div>
  );
}
