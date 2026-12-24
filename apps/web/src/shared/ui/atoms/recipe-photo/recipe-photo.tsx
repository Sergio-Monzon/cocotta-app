import { useState } from 'react';
import { FormattedMessage } from 'react-intl';

import { Icon } from '../icon/icon';
import { drawingsOf } from './empty-plates';
import styles from './recipe-photo.module.css';

type RecipePhotoProps = {
  /** What it shows, or an empty text where the title beside it already says it. */
  alt: string;
  /**
   * The square of a row of «Mis recetas», the whole width of the page of the recipe, or the top of the
   * card of a public one.
   */
  size: 'thumb' | 'detail' | 'card';
  /** It could not be shown, for whoever has to do or to say something about it. */
  onBroken?: () => void;
} & (
  | {
      /** The address of the copy to show. */
      src: string;
    }
  | {
      /** `null` when the recipe has no photo. */
      src: string | null;
      /** The recipe that gets an empty plate while it has none. */
      recipeId: string;
    }
);

/**
 * The photo of a recipe (G2 § 16): the square of 96 px of «Mis recetas» (rc1), the one of its page (rc4)
 * or the one of its card. Without a photo, an empty plate, which is an adornment and on the page also says
 * «Sin foto» under it (D-NOPHOTO). The browser asks for the photo when it is about to be seen: its link is
 * signed, and each one that is not needed is a request less to the storage (ADR-0016). That link lasts an
 * hour at most, so a page left open can find it expired: its place then says that it did not load, and
 * never shows the plate, which would say that there is none. A small one leaves the words to its row or
 * its card, which has to say them after the title.
 */
export function RecipePhoto(props: RecipePhotoProps) {
  const { src, alt, size, onBroken } = props;
  // By its address, so that a new link is tried again.
  const [broken, setBroken] = useState<string>();
  const place = [styles.place, styles[size]].join(' ');
  if (src === null && 'recipeId' in props) {
    const { cloth, plate } = drawingsOf(props.recipeId);
    const drawing = (
      <span className={place}>
        <img className={styles.cloth} src={cloth} alt="" />
        <img
          className={[styles.plate, plate.wide && styles.wide].filter(Boolean).join(' ')}
          src={plate.src}
          alt=""
        />
      </span>
    );
    if (size !== 'detail') return drawing;
    return (
      <div className={styles.captioned}>
        {drawing}
        <p className={styles.without}>
          <FormattedMessage id="receta.sin_foto" />
        </p>
      </div>
    );
  }
  const lost = src === broken;
  return (
    <span className={place}>
      {lost ? (
        <span className={styles.icon}>
          <Icon name="image" />
        </span>
      ) : (
        <img
          className={styles.photo}
          src={src ?? undefined}
          alt={alt}
          loading="lazy"
          decoding="async"
          onError={() => {
            setBroken(src ?? undefined);
            onBroken?.();
          }}
        />
      )}
      {size === 'detail' && (
        // On the page before its message, so that it is announced.
        <span role="status">{lost && <FormattedMessage id="receta.foto.error" />}</span>
      )}
    </span>
  );
}
