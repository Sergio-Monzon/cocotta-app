import { useId, useLayoutEffect, useRef } from 'react';
import { FormattedMessage } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { Cocotte } from '../../shared/ui/atoms/cocotte/cocotte';
import { Icon } from '../../shared/ui/atoms/icon/icon';
import { LinkButton } from '../../shared/ui/atoms/link-button/link-button';
import { Status } from '../../shared/ui/molecules/status/status';
import { ignoreHeldKey } from '../../shared/ui/screen/use-press-guard';
import styles from './mark-view.module.css';
import type { MarkErrorId } from './marks';

/**
 * Whether the recipe is marked today. `celebrated` if the person has just done it here, `already` if
 * they tried and it was, and `withdrawn` if they have just withdrawn it.
 */
export type Mark = 'unknown' | 'unmarked' | 'marked' | 'already' | 'celebrated' | 'withdrawn';

interface MarkViewProps {
  /** Of the recipe. */
  title: string;
  mark: Mark;
  /** It is taking long enough to say so. */
  sending?: boolean;
  /** Why it was not marked, or its mark not withdrawn. */
  errorId?: MarkErrorId | undefined;
  onMark: () => void;
  /** Absent while the page does not know of which day the mark is. */
  onWithdraw?: (() => void) | undefined;
}

/** Moves the page just enough to show it over the tab bar. */
function bringIntoSight(element: Element | null) {
  const still = document.documentElement.dataset.motion === 'reduce';
  element?.scrollIntoView({ block: 'nearest', behavior: still ? 'instant' : 'smooth' });
}

/**
 * «Marcar como cocinada», at the end of a recipe (f2, f5, f6 and f7 of M5). Its place is as high in each state,
 * so that nothing under it moves.
 */
export function MarkView({
  title,
  mark,
  sending = false,
  errorId,
  onMark,
  onWithdraw,
}: MarkViewProps) {
  const done = useRef<HTMLParagraphElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const message = useRef<HTMLDivElement>(null);
  const offered = mark === 'unmarked' || mark === 'withdrawn';
  // What had the focus is gone. This also says what there is now to whoever does not see it.
  useLayoutEffect(() => {
    if (mark === 'already') done.current?.focus();
    if (mark === 'withdrawn') button.current?.focus();
  }, [mark]);
  useLayoutEffect(() => {
    if (errorId !== undefined || mark === 'withdrawn') bringIntoSight(message.current);
  }, [errorId, mark]);
  return (
    <div className={styles.place} onKeyDown={ignoreHeldKey}>
      {offered && (
        <Button
          ref={button}
          variant="secondary"
          size="detail"
          icon="cocinada"
          labelId="receta.marcar"
          inactive={sending}
          onClick={onMark}
        />
      )}
      {mark === 'celebrated' && <BriefCelebration sending={sending} onWithdraw={onWithdraw} />}
      {(mark === 'marked' || mark === 'already') && (
        <div>
          <p ref={done} tabIndex={-1} className={styles.done}>
            <Icon name="cocinada" />
            <span>
              <FormattedMessage id="receta.marcada.hoy" />
            </span>
          </p>
          {onWithdraw && (
            <div className={styles.withdraw}>
              <LinkButton
                labelId="receta.quitar_marca"
                nameId="receta.quitar_marca.a11y"
                values={{ titulo: title }}
                inactive={sending}
                onClick={onWithdraw}
              />
            </div>
          )}
        </div>
      )}
      {/* Its live regions are on the page before the message goes in, so that it is announced. */}
      <div ref={message}>
        <Status tone={errorId === undefined ? 'info' : 'error'}>
          {errorId !== undefined ? (
            <FormattedMessage id={errorId} />
          ) : sending ? (
            <FormattedMessage
              id={offered ? 'receta.marcar.enviando' : 'receta.quitar_marca.enviando'}
            />
          ) : (
            mark === 'withdrawn' && <FormattedMessage id="receta.deshecha" />
          )}
        </Status>
      </div>
    </div>
  );
}

/**
 * The brief celebration (f3 of M5, S8), where the button was. Its message takes the focus, which says it
 * whole to whoever does not see it, and the page moves just enough to show the card over the tab bar.
 */
function BriefCelebration({ sending, onWithdraw }: Pick<MarkViewProps, 'sending' | 'onWithdraw'>) {
  const id = useId();
  const card = useRef<HTMLDivElement>(null);
  const message = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    message.current?.focus({ preventScroll: true });
    bringIntoSight(card.current);
  }, []);
  return (
    <div ref={card} className={styles.card}>
      <div className={styles.cocotte}>
        <Cocotte celebrates="brief" />
      </div>
      <div className={styles.content}>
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
        {onWithdraw && (
          <div className={styles.withdraw}>
            <LinkButton
              labelId="receta.deshacer"
              nameId="receta.deshacer.a11y"
              inactive={sending}
              onClick={onWithdraw}
            />
          </div>
        )}
      </div>
    </div>
  );
}
