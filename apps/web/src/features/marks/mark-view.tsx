import { useLayoutEffect, useRef } from 'react';
import { FormattedMessage } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { Icon } from '../../shared/ui/atoms/icon/icon';
import { Status } from '../../shared/ui/molecules/status/status';
import styles from './mark-view.module.css';
import type { MarkErrorId } from './marks';

interface MarkViewProps {
  /** Whether the recipe is marked today, and whether the person has just done it here. */
  mark: 'unknown' | 'unmarked' | 'marked' | 'just-marked';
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
    if (mark === 'just-marked') done.current?.focus();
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
      {(mark === 'marked' || mark === 'just-marked') && (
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
