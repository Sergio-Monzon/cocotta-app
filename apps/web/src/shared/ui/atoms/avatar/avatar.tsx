import styles from './avatar.module.css';

interface AvatarProps {
  /** The alias of the person, without its «@», which always goes beside it as text. */
  alias: string;
  /** The one of a profile, and not the one of a line. */
  large?: boolean;
}

/**
 * The avatar of a person: the initial of their alias (D-AVATAR). Only for the eye: the alias beside it
 * says the same and more.
 */
export function Avatar({ alias, large = false }: AvatarProps) {
  return (
    <span
      aria-hidden="true"
      className={[styles.avatar, large ? styles.large : undefined].join(' ')}
    >
      {alias.charAt(0).toUpperCase()}
    </span>
  );
}
