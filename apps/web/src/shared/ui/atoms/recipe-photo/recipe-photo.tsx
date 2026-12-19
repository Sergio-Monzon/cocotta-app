import { FormattedMessage } from 'react-intl';

import { Icon } from '../icon/icon';
import styles from './recipe-photo.module.css';

interface RecipePhotoProps {
  /** The address of the copy to show, or `null` when the recipe has no photo. */
  src: string | null;
  /** What it shows, or an empty text where the title beside it already says it. */
  alt: string;
  /** The square of a row of «Mis recetas», or the whole width of the page of the recipe. */
  size: 'thumb' | 'detail';
}

/**
 * The photo of a recipe (G2 § 16): the square of 96 px of «Mis recetas» (rc1) or the one of its page
 * (rc4). Without a photo, its place with the pot of the board, which on the page also says «Sin foto»
 * (rc5). The browser asks for it when it is about to be seen: its link is signed, and each one that
 * is not needed is a request less to the storage (ADR-0016).
 */
export function RecipePhoto({ src, alt, size }: RecipePhotoProps) {
  if (src !== null) {
    return (
      <img
        className={[styles.photo, styles[size]].join(' ')}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
      />
    );
  }
  return (
    <div className={[styles.photo, styles[size], styles.empty].join(' ')}>
      <span className={styles.icon}>
        <Icon name="cooking-pot" />
      </span>
      {size === 'detail' && (
        <span>
          <FormattedMessage id="receta.sin_foto" />
        </span>
      )}
    </div>
  );
}
