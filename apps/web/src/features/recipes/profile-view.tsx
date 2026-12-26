import type { PublicProfileResponse } from '@cocotta/contracts';
import { Fragment, useId, useLayoutEffect, useRef } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';
import { useHistoryState } from 'wouter/use-browser-location';

import { Avatar } from '../../shared/ui/atoms/avatar/avatar';
import { ButtonLink } from '../../shared/ui/atoms/button-link/button-link';
import { ViewTabs } from '../../shared/ui/molecules/view-tabs/view-tabs';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import type { PublicCollectionSummary } from '../collections/collections';
import { ProfileCollections } from '../collections/profile-collections';
import styles from './profile-view.module.css';
import { RecipePagesView } from './recipe-pages-view';
import {
  FROM_CARD_STATE,
  openedFromCard,
  profileCollectionsHref,
  profileHref,
} from './recipe-routes';
import type { RecipePages } from './use-recipe-pages';

interface ProfileViewProps {
  profile: PublicProfileResponse;
  /** Their public collections that have something to show, if any. */
  collections: readonly PublicCollectionSummary[];
  /** The recipes that they published. */
  pages: RecipePages;
  /** Whether the address is the one of «Colecciones». */
  inCollections: boolean;
}

/**
 * The public profile of an alias (u1 of M4, D-PROFILETABS): its initial, the alias, and its recipes and
 * its collections, one at a time. Whoever has only one kind has no tabs. Whoever only has collections has a
 * profile too (ADR-0019 § 4). No followers.
 */
export function ProfileView({
  profile: { alias, recipeCount },
  collections,
  pages,
  inCollections,
}: ProfileViewProps) {
  const intl = useIntl();
  const titleId = useId();
  const both = recipeCount > 0 && collections.length > 0;
  const showsCollections = collections.length > 0 && (inCollections || recipeCount === 0);
  const view = useViewFocus(showsCollections);
  // The tabs change the entry of the history, which goes on saying where «Volver» goes.
  const state = openedFromCard(useHistoryState<unknown>()) ? FROM_CARD_STATE : undefined;
  const recipesHref = profileHref(alias);
  const collectionsHref = profileCollectionsHref(alias);
  return (
    <div className={styles.screen}>
      <div className={styles.person}>
        <Avatar alias={alias} large />
        <div className={styles.about}>
          <ScreenTitle
            tabName={
              both && showsCollections
                ? intl.formatMessage({ id: 'perfil.colecciones.titulo' }, { alias })
                : undefined
            }
          >
            <FormattedMessage id="perfil.alias" values={{ alias: breakable(alias) }} />
          </ScreenTitle>
        </div>
      </div>
      <div className={styles.views}>
        {both && (
          <ViewTabs
            name={intl.formatMessage({ id: 'perfil.alias' }, { alias })}
            views={[
              { href: recipesHref, labelId: 'perfil.recetas', values: { n: recipeCount } },
              {
                href: collectionsHref,
                labelId: 'perfil.colecciones',
                values: { n: collections.length },
              },
            ]}
            current={showsCollections ? collectionsHref : recipesHref}
            state={state}
          />
        )}
        <section ref={view} tabIndex={-1} aria-labelledby={titleId} className={styles.view}>
          {/* The tab already shows it. */}
          <h2 id={titleId} className={both ? styles.heard : styles.heading}>
            {showsCollections ? (
              <FormattedMessage id="perfil.colecciones" values={{ n: collections.length }} />
            ) : (
              <FormattedMessage id="perfil.recetas" values={{ n: recipeCount }} />
            )}
          </h2>
          {showsCollections ? (
            <ProfileCollections
              collections={collections}
              recipesShown={pages.recipes.length}
              titleId={titleId}
            />
          ) : (
            <RecipePagesView pages={pages} byline={false} />
          )}
        </section>
      </div>
    </div>
  );
}

/** Where the focus goes when the person changes the tab: to what it opens, which is right under it. */
function useViewFocus(showsCollections: boolean) {
  const view = useRef<HTMLElement>(null);
  const shown = useRef(showsCollections);
  useLayoutEffect(() => {
    if (shown.current === showsCollections) return;
    shown.current = showsCollections;
    view.current?.focus({ preventScroll: true });
  }, [showsCollections]);
  return view;
}

/** The alias, which can go on in another line after each «_» before a word has to break. */
function breakable(alias: string) {
  return alias.split(/(?<=_)/u).map((part, at) => (
    <Fragment key={at}>
      {at > 0 && <wbr />}
      {part}
    </Fragment>
  ));
}

/** While the profile arrives, or when it could not: only its live region, so that it is announced. */
export function ProfileWaitingView({ pages }: { pages: RecipePages }) {
  return (
    <div className={styles.screen}>
      <RecipePagesView pages={pages} byline={false} />
    </div>
  );
}

/**
 * What takes the place of a profile that is not there (u2 of M4). It says the same of an alias that never
 * was, of a deleted account, of one that changed its alias and of one that published nothing.
 */
export function ProfileUnavailableView() {
  return (
    <div className={styles.screen}>
      <ScreenTitle>
        <FormattedMessage id="perfil.no_disponible.titulo" />
      </ScreenTitle>
      <p className={styles.lead}>
        <FormattedMessage id="perfil.no_disponible.texto" />
      </p>
      <ButtonLink href="/" labelId="receta.no_disponible.accion" size="detail" />
    </div>
  );
}
