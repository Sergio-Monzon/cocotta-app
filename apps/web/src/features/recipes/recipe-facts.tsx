import type { RecipeResponse } from '@cocotta/contracts';
import type { ReactNode } from 'react';
import { FormattedMessage, useIntl, type IntlShape } from 'react-intl';

import type { MessageId } from '../../shared/i18n/message-ids';
import { Icon, type IconName } from '../../shared/ui/atoms/icon/icon';
import styles from './recipe-facts.module.css';

type Difficulty = NonNullable<RecipeResponse['difficulty']>;

/** Each level with its own icon of G1 and its name (D-DIFFICULTYAUTHOR). */
export const DIFFICULTIES = {
  easy: { icon: 'dificultad-facil', nameId: 'receta.dificultad.facil' },
  medium: { icon: 'dificultad-media', nameId: 'receta.dificultad.media' },
  hard: { icon: 'dificultad-dificil', nameId: 'receta.dificultad.dificil' },
} as const satisfies Record<Difficulty, { icon: IconName; nameId: MessageId }>;

/** A time of the catalog, such as «4 h 30 min». */
export function durationOf(intl: IntlShape, minutes: number): string {
  return intl.formatMessage(
    { id: 'receta.duracion' },
    { horas: Math.floor(minutes / 60), minutos: minutes % 60 },
  );
}

/** The facts of a recipe, side by side while they fit (G2 § 16, «Anatomía»). */
export function Facts({ strong = false, children }: { strong?: boolean; children: ReactNode }) {
  return (
    <span className={[styles.facts, strong ? styles.strong : undefined].join(' ')}>{children}</span>
  );
}

/** A fact, with its icon and its text: never only one of them. */
export function Fact({ icon, children }: { icon: IconName; children: ReactNode }) {
  return (
    <span className={styles.fact}>
      <Icon name={icon} />
      <span>{children}</span>
    </span>
  );
}

/**
 * The difficulty that the author chose. Its icon tells whoever sees it what «Media» is about, so
 * whoever does not see it hears «Dificultad: Media».
 */
export function DifficultyFact({ level }: { level: Difficulty }) {
  const intl = useIntl();
  const { icon, nameId } = DIFFICULTIES[level];
  const nivel = intl.formatMessage({ id: nameId });
  return (
    <Fact icon={icon}>
      <span aria-hidden="true">{nivel}</span>
      <span className={styles.heard}>
        <FormattedMessage id="receta.dificultad.a11y" values={{ nivel }} />
      </span>
    </Fact>
  );
}
