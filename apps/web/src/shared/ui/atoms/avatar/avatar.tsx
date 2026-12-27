import { useState } from 'react';

import styles from './avatar.module.css';
import { DRAWINGS } from './avatar-drawings';

/** What a person can choose. The atom knows no contract, and the compiler checks that both agree. */
export type AvatarImage =
  | { readonly kind: 'initial' }
  | { readonly kind: 'drawing'; readonly drawing: keyof typeof DRAWINGS }
  | { readonly kind: 'photo'; readonly photo: string };

interface AvatarProps {
  /** The alias of the person, without its «@», which always goes beside it as text. */
  alias: string;
  /** The image that the person chose. */
  avatar: AvatarImage;
  /** The one of a profile, and not the one of a line. */
  large?: boolean;
}

/**
 * The avatar of a person (D-AVATAR): the initial of their alias, one of our drawings or their photo. Only
 * for the eye: the alias beside it says who it is. A photo that does not load leaves the initial.
 */
export function Avatar({ alias, avatar, large = false }: AvatarProps) {
  const [broken, setBroken] = useState<string>();
  const src =
    avatar.kind === 'photo'
      ? avatar.photo
      : avatar.kind === 'drawing'
        ? DRAWINGS[avatar.drawing]
        : undefined;
  return (
    <span
      aria-hidden="true"
      className={[styles.avatar, large ? styles.large : undefined].filter(Boolean).join(' ')}
    >
      {src === undefined || src === broken ? (
        alias.charAt(0).toUpperCase()
      ) : (
        <img
          src={src}
          alt=""
          decoding="async"
          onError={() => {
            setBroken(src);
          }}
        />
      )}
    </span>
  );
}
