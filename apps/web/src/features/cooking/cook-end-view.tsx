import { useId, useLayoutEffect, useRef } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { ButtonLink } from '../../shared/ui/atoms/button-link/button-link';
import { Cocotte } from '../../shared/ui/atoms/cocotte/cocotte';
import { Status } from '../../shared/ui/molecules/status/status';
import { goToTheFoot } from '../../shared/ui/screen/bring-into-sight';
import { ScreenInPlace, ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { ignoreHeldKey } from '../../shared/ui/screen/use-press-guard';
import type { MarkErrorId } from '../marks/marks';
import type { Mark } from '../marks/use-recipe-mark';
import styles from './cook.module.css';
import { MarkErrorWindow } from './mark-error-window';
import { useCookLayout, useFloatingErrors } from './use-cook-layout';

interface CookEndViewProps {
  /** The title of the recipe, which is only heard: the screen shows nothing of it. */
  title: string;
  mark: Mark;
  /** It is taking long enough to say so. */
  sending?: boolean;
  /** Why it was not marked. */
  errorId?: MarkErrorId | undefined;
  /** How many times in a row it has failed. */
  errorTimes?: number;
  /** For the window of an error, which has no place on a low page with large text. */
  onRetry?: () => void;
  onCloseError?: () => void;
  /** Where whoever is signed out signs in and comes back. Absent with a session. */
  signInHref?: string | undefined;
  onMark: () => void;
  /** To the last step. */
  onBack: () => void;
  /** To the page of the recipe. */
  onLeave: () => void;
}

/** What the end says of the mark, if anything. */
export function endNote(mark: Mark, signedOut: boolean) {
  if (signedOut) return 'sin_sesion';
  return mark === 'marked' || mark === 'already' ? 'marcada' : 'nada';
}

/**
 * The end of «Cocinar ahora» (S8 of M5): marking the recipe (u2), or saying that it is already marked
 * today (u8). `CookDoneView` is what comes after marking it. «Volver a la receta» can be where «Terminar»
 * was, so `onLeave` has to ignore the second tap of a double one (`usePressGuard`).
 */
export function CookEndView({
  title,
  mark,
  sending = false,
  errorId,
  errorTimes = 1,
  onRetry = () => undefined,
  onCloseError = () => undefined,
  signInHref,
  onMark,
  onBack,
  onLeave,
}: CookEndViewProps) {
  const intl = useIntl();
  const id = useId();
  const layout = useCookLayout();
  const floats = useFloatingErrors() && errorId !== undefined;
  const beside = layout !== 'lying';
  const note = endNote(mark, signInHref !== undefined);
  const marked = note === 'marcada';
  const withdrawn = mark === 'withdrawn';
  const button = useRef<HTMLButtonElement>(null);
  // «Deshacer», which had the focus, is gone. What the button says after its name tells why.
  useLayoutEffect(() => {
    if (withdrawn) button.current?.focus();
  }, [withdrawn]);
  useLayoutEffect(() => {
    if ((errorId !== undefined && !floats) || withdrawn) goToTheFoot();
  }, [errorId, floats, withdrawn]);
  const heading = (
    <ScreenTitle
      look="display"
      tabName={intl.formatMessage({ id: 'cocinar.fin.pestana' }, { titulo: title })}
      describedBy={note === 'nada' ? id : `${id} ${id}-note`}
    >
      <FormattedMessage id="cocinar.fin.titulo" />
    </ScreenTitle>
  );
  // Its live regions are on the page before the message goes in, so that it is announced.
  const notice = (
    <div key="notice" className={styles.said}>
      <Status
        id={`${id}-withdrawn`}
        tone={errorId === undefined || floats ? 'info' : 'error'}
        quiet={withdrawn}
      >
        {floats ? null : errorId !== undefined ? (
          <FormattedMessage id={errorId} />
        ) : sending ? (
          <FormattedMessage id="receta.marcar.enviando" />
        ) : (
          withdrawn && <FormattedMessage id="receta.deshecha" />
        )}
      </Status>
    </div>
  );
  const choice =
    signInHref !== undefined ? (
      <ButtonLink
        key="mark"
        href={signInHref}
        labelId="receta.marcar"
        icon="cocinada"
        size="detail"
      />
    ) : marked ? null : (
      // Until it knows, its place stays, so that nothing moves when it comes.
      <div
        key="mark"
        className={styles.mark}
        style={mark === 'unknown' ? { visibility: 'hidden' } : undefined}
      >
        <Button
          ref={button}
          aria-describedby={withdrawn ? `${id}-withdrawn` : undefined}
          size="detail"
          icon="cocinada"
          labelId="receta.marcar"
          inactive={sending}
          onClick={onMark}
        />
      </div>
    );
  const leave =
    marked || !beside ? (
      <Button
        key="leave"
        variant={marked ? 'primary' : 'secondary'}
        size="detail"
        labelId="receta.volver"
        onClick={onLeave}
      />
    ) : null;
  return (
    <div className={styles.screen} onKeyDown={ignoreHeldKey}>
      <div className={styles.group}>
        <div className={styles.end}>
          <div className={styles.cocotte}>
            <Cocotte />
          </div>
          {/* The button that had the focus is gone, and the title says why. */}
          {mark === 'already' ? <ScreenInPlace>{heading}</ScreenInPlace> : heading}
          <p id={id} hidden>
            {title}
          </p>
          {note !== 'nada' && (
            <p id={`${id}-note`} className={marked ? styles.note : styles.signIn}>
              <FormattedMessage id={marked ? 'cocinar.fin.marcada' : 'cocinar.fin.sin_sesion'} />
            </p>
          )}
        </div>
        <div className={styles.actions}>
          {/* With its keys, a notice that changes place is still the same one. */}
          {layout === 'upright' ? [notice, choice, leave] : [choice, leave, notice]}
        </div>
      </div>
      {!marked && (
        <div className={styles.navigation}>
          <div className={styles.back}>
            <Button
              variant="secondary"
              size="cook"
              icon="atras"
              compactIcon
              labelId="cocinar.atras"
              nameId="cocinar.fin.atras.a11y"
              onClick={onBack}
            />
          </div>
          {beside && (
            <Button variant="secondary" size="cook" labelId="receta.volver" onClick={onLeave} />
          )}
        </div>
      )}
      {floats && (
        <MarkErrorWindow
          errorId={errorId}
          times={errorTimes}
          sending={sending}
          onRetry={onRetry}
          onClose={onCloseError}
        />
      )}
    </div>
  );
}
