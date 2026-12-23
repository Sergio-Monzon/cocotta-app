import { useState } from 'react';
import { FormattedMessage } from 'react-intl';

import { Icon } from '../icon/icon';
import styles from './recipe-photo.module.css';

interface RecipePhotoProps {
  /** The address of the copy to show, or `null` when the recipe has no photo. */
  src: string | null;
  /** What it shows, or an empty text where the title beside it already says it. */
  alt: string;
  /**
   * The square of a row of «Mis recetas», the whole width of the page of the recipe, or the top of the
   * card of a public one, which draws its own place when there is no photo.
   */
  size: 'thumb' | 'detail' | 'card';
  /** It could not be shown, for a page that has to do something about it. */
  onBroken?: () => void;
}

/**
 * The photo of a recipe (G2 § 16): the square of 96 px of «Mis recetas» (rc1) or the one of its page
 * (rc4). Without a photo, its place with the pot of the board, which on the page also says «Sin foto»
 * (rc5). The browser asks for it when it is about to be seen: its link is signed, and each one that
 * is not needed is a request less to the storage (ADR-0016). That link lasts an hour at most, so a
 * page left open can find it expired: its place then says what the photo shows, and never «Sin foto».
 */
export function RecipePhoto({ src, alt, size, onBroken }: RecipePhotoProps) {
  // By its address, so that a new link is tried again.
  const [broken, setBroken] = useState<string>();
  if (src !== null && src !== broken) {
    return (
      <img
        className={[styles.photo, styles[size]].join(' ')}
        src={src}
        alt={alt}
        loading="lazy"
        decoding="async"
        onError={() => {
          setBroken(src);
          onBroken?.();
        }}
      />
    );
  }
  return (
    <div className={[styles.photo, styles[size], styles.empty].join(' ')}>
      <span className={styles.icon}>
        <Icon name="cooking-pot" />
      </span>
      {size === 'detail' && (
        <span>{src === null ? <FormattedMessage id="receta.sin_foto" /> : alt}</span>
      )}
    </div>
  );
}
