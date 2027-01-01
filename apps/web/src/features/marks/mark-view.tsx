import { useId, useLayoutEffect, useRef } from 'react';
import { FormattedMessage } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { Cocotte } from '../../shared/ui/atoms/cocotte/cocotte';
import { Icon } from '../../shared/ui/atoms/icon/icon';
import { Status } from '../../shared/ui/molecules/status/status';
import styles from './mark-view.module.css';
import type { MarkErrorId } from './marks';

/**
 * Whether the recipe is marked today. `celebrated` if the person has just done it here, and
 * `already` if they tried and it was.
 */
export type Mark = 'unknown' | 'unmarked' | 'marked' | 'already' | 'celebrated';

interface MarkViewProps {
  mark: Mark;
  /** It is taking long enough to say so. */
  sending?: boolean;
  /** Why it was not marked. */
  errorId?: MarkErrorId | undefined;
  onMark: () => void;
}

/**
 * «Marcar como cocinada», at the end of a recipe (f2, f5 and f7 of M5). Its place is as high in each state,
 * so that nothing under it moves.
 */
export function MarkView({ mark, sending = false, errorId, onMark }: MarkViewProps) {
  const done = useRef<HTMLParagraphElement>(null);
  // The button that had the focus is gone. This also says it to whoever does not see it.
  useLayoutEffect(() => {
    if (mark === 'already') done.current?.focus();
  }, [mark]);
  return (
    <div className={styles.place}>
      {mark === 'unmarked' && (
        <Button
          variant="secondary"
          size="detail"
          icon="cocinada"
          labelId="receta.marcar"
          inactive={sending}
          onClick={onMark}
        />
      )}
      {mark === 'celebrated' && <BriefCelebration />}
      {(mark === 'marked' || mark === 'already') && (
        <p ref={done} tabIndex={-1} className={styles.done}>
          <Icon name="cocinada" />
          <span>
            <FormattedMessage id="receta.marcada.hoy" />
          </span>
        </p>
      )}
      {/* Its live regions are on the page before the message goes in, so that it is announced. */}
      <Status tone={errorId === undefined ? 'info' : 'error'}>
        {errorId !== undefined ? (
          <FormattedMessage id={errorId} />
        ) : (
          sending && <FormattedMessage id="receta.marcar.enviando" />
        )}
      </Status>
    </div>
  );
}

/**
 * The brief celebration (f3 of M5, S8), where the button was. Its message takes the focus, which says it
 * whole to whoever does not see it, and the page moves just enough to show the card over the tab bar.
 */
function BriefCelebration() {
  const id = useId();
  const card = useRef<HTMLDivElement>(null);
  const message = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    message.current?.focus({ preventScroll: true });
    const still = document.documentElement.dataset.motion === 'reduce';
    card.current?.scrollIntoView({ block: 'nearest', behavior: still ? 'instant' : 'smooth' });
  }, []);
  return (
    <div ref={card} className={styles.card}>
      <div className={styles.cocotte}>
        <Cocotte celebrates="brief" />
      </div>
      <div
        ref={message}
        role="group"
        tabIndex={-1}
        aria-labelledby={`${id}-done ${id}-marked`}
        className={styles.message}
      >
        <p id={`${id}-done`} className={styles.title}>
          <FormattedMessage id="celebrar.hecho" />
        </p>
        <p className={styles.done}>
          <Icon name="cocinada" />
          <span id={`${id}-marked`}>
            <FormattedMessage id="celebrar.marcada" />
          </span>
        </p>
      </div>
    </div>
  );
}
