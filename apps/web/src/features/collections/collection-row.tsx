import type { ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';
import { Link as RouteLink } from 'wouter';

import { Icon } from '../../shared/ui/atoms/icon/icon';
import { useLostPhoto } from '../recipes/lost-photo';
import { Fact, Facts } from '../recipes/recipe-facts';
import styles from './collection-row.module.css';
import plates from './plate-stack.svg?no-inline';

/** Between what is seen apart, for the name of the link. */
const SPACE = ' ';

interface CollectionRowProps {
  href: string;
  /** It is about to open here, and not in another tab. */
  onOpen?: () => void;
  /** What its entry of the history carries, such as which screen opened it. */
  state?: object;
  name: ReactNode;
  /** Of whose it is, where the page does not say it. */
  alias?: string | undefined;
  /** How many recipes it has. Absent while nobody knows. */
  count?: number | undefined;
  /** Who sees it. Absent where everything is public. */
  isPublic?: boolean;
  /**
   * Among the collections of others: the photo of one of its recipes, or `null` if none has one. With it
   * the row has a picture, and no line under it.
   */
  photo?: string | null;
}

/**
 * A row that opens a list of recipes, such as a collection (c1 of M4): a single link, as wide as the
 * row. Its name is all that it says.
 */
export function CollectionRow({
  href,
  state,
  onOpen,
  name,
  alias,
  count,
  isPublic,
  photo,
}: CollectionRowProps) {
  return (
    <RouteLink
      href={href}
      state={state}
      onClick={onOpen}
      className={[styles.row, photo !== undefined && styles.pictured].filter(Boolean).join(' ')}
    >
      {photo !== undefined && <Picture photo={photo} />}
      <span className={styles.about}>
        <span className={styles.name}>{name}</span>
        {alias !== undefined && (
          <>
            {SPACE}
            <Facts>
              <span>
                <FormattedMessage id="perfil.alias" values={{ alias }} />
              </span>
            </Facts>
          </>
        )}
        {count !== undefined && (
          <>
            {SPACE}
            <Facts>
              <span>
                <FormattedMessage id="coleccion.cuantas" values={{ n: count }} />
              </span>
              {isPublic !== undefined && (
                <>
                  {SPACE}
                  <WhoSeesIt isPublic={isPublic} />
                </>
              )}
            </Facts>
          </>
        )}
      </span>
      <Icon name="chevron-right" />
    </RouteLink>
  );
}

/**
 * The photo on a pile, or a pile of plates without one or if it does not load (D-COLLECTIONPHOTO). An
 * adornment: what is beside it says which one it is, so a photo that is lost needs no words either.
 */
export function Picture({ photo }: { photo: string | null }) {
  const { lost, onBroken } = useLostPhoto(photo);
  return photo === null || lost ? (
    <img src={plates} alt="" className={styles.plates} />
  ) : (
    <span className={styles.pile}>
      <img
        src={photo}
        alt=""
        // Its link is signed: the ones that nobody gets to see are not asked for (ADR-0016).
        loading="lazy"
        decoding="async"
        onError={onBroken}
        className={styles.photo}
      />
    </span>
  );
}

/** «Pública» or «Privada», with its icon: never only one of them. */
export function WhoSeesIt({ isPublic }: { isPublic: boolean }) {
  return (
    <Fact icon={isPublic ? 'globe' : 'lock'}>
      <FormattedMessage id="receta.visibilidad" values={{ publica: isPublic ? 'si' : 'no' }} />
    </Fact>
  );
}
