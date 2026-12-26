import type { CollectionCoverPageResponse } from '@cocotta/contracts';
import { useLayoutEffect, useRef, useState } from 'react';
import { FormattedMessage } from 'react-intl';

import { Icon } from '../../shared/ui/atoms/icon/icon';
import { Sheet } from '../../shared/ui/molecules/sheet/sheet';
import { MorePagesView, useNewRecipeFocus } from '../recipes/more-pages-view';
import { Facts } from '../recipes/recipe-facts';
import type { Pages } from '../recipes/use-pages';
import styles from './cover-sheet.module.css';

/** A recipe that can represent a collection. */
export type Cover = CollectionCoverPageResponse['covers'][number];

/** The ones that have arrived, and how to bring more. */
export type Covers = Pick<Pages<Cover, unknown>, 'recipes' | 'status' | 'onMore' | 'onRetry'>;

/** Between what is seen apart, for the name of the button. */
const SPACE = ' ';

interface CoverSheetProps {
  open: boolean;
  covers: Covers;
  /** The one that represents it now, which comes first. */
  current: Cover;
  onChoose: (cover: Cover) => void;
  /** Closes it and changes nothing. */
  onClose: () => void;
}

/**
 * Which recipe represents a collection (T7i): one tap chooses it, and the form saves it with the rest.
 * They are buttons and not radio buttons, so that nothing is chosen by moving through them. The page gives
 * it another `key` each time it opens.
 */
export function CoverSheet({ open, covers, current, onChoose, onClose }: CoverSheetProps) {
  // The order that it opened with stays while it moves away.
  const [opened] = useState(current);
  const all = [opened, ...covers.recipes.filter(({ id }) => id !== opened.id)];
  const list = useRef<HTMLUListElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  useNewRecipeFocus(list, all.length);
  // After the sheet gives it to its title.
  useLayoutEffect(() => {
    if (open) list.current?.querySelector('button')?.focus();
  }, [open]);
  return (
    <Sheet open={open} titleId="coleccion.foto.elegir" titleRef={title} onClose={onClose}>
      <ul ref={list} className={styles.covers}>
        {all.map((cover) => (
          <li key={cover.id}>
            <Option
              cover={cover}
              current={cover.id === current.id}
              ambiguous={all.some(
                ({ id, title: other }) => id !== cover.id && other === cover.title,
              )}
              onClick={() => {
                onChoose(cover);
              }}
            />
          </li>
        ))}
      </ul>
      <div className={styles.more}>
        <MorePagesView more={covers} afterRetry={title} />
      </div>
    </Sheet>
  );
}

interface OptionProps {
  cover: Cover;
  current: boolean;
  /** Another one has the same title, so it says whose it is. */
  ambiguous: boolean;
  onClick: () => void;
}

function Option({ cover: { title, alias, photo }, current, ambiguous, onClick }: OptionProps) {
  return (
    <button
      type="button"
      className={styles.cover}
      aria-current={current || undefined}
      onClick={onClick}
    >
      <span className={styles.photo}>
        {/* Its title says which one it is, also if the photo does not arrive. */}
        <img src={photo} alt="" loading="lazy" decoding="async" />
        {current && (
          <span className={styles.mark}>
            <Icon name="check" />
          </span>
        )}
      </span>
      <span className={styles.title}>{title}</span>
      {ambiguous && (
        <>
          {SPACE}
          <Facts>
            <span>
              {alias === null ? (
                <FormattedMessage id="receta.autor.eliminado" />
              ) : (
                <FormattedMessage id="perfil.alias" values={{ alias }} />
              )}
            </span>
          </Facts>
        </>
      )}
    </button>
  );
}
