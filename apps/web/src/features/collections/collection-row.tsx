import type { ReactNode } from 'react';
import { FormattedMessage } from 'react-intl';
import { Link as RouteLink } from 'wouter';

import { Icon } from '../../shared/ui/atoms/icon/icon';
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
  /** Among the collections of others: with a pile of plates, and no line under it. */
  drawn?: boolean;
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
  drawn = false,
}: CollectionRowProps) {
  return (
    <RouteLink
      href={href}
      state={state}
      onClick={onOpen}
      className={[styles.row, drawn && styles.drawn].filter(Boolean).join(' ')}
    >
      {drawn && <img src={plates} alt="" className={styles.plates} />}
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

/** «Pública» or «Privada», with its icon: never only one of them. */
export function WhoSeesIt({ isPublic }: { isPublic: boolean }) {
  return (
    <Fact icon={isPublic ? 'globe' : 'lock'}>
      <FormattedMessage id="receta.visibilidad" values={{ publica: isPublic ? 'si' : 'no' }} />
    </Fact>
  );
}
