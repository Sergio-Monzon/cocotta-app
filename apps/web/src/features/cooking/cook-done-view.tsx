import { useId, useLayoutEffect } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { Cocotte } from '../../shared/ui/atoms/cocotte/cocotte';
import { Status } from '../../shared/ui/molecules/status/status';
import { goToTheFoot } from '../../shared/ui/screen/bring-into-sight';
import { ScreenInPlace, ScreenTitle } from '../../shared/ui/screen/screen-focus';
import { ignoreHeldKey } from '../../shared/ui/screen/use-press-guard';
import { MarkedCard, MarkedLine } from '../marks/marked-card';
import type { MarkErrorId } from '../marks/marks';
import styles from './cook.module.css';
import { useCookLayout } from './use-cook-layout';

interface CookDoneViewProps {
  title: string;
  /** The address of its photo. `null` without one, and absent while it is not known. */
  photo: string | null | undefined;
  /** It could not be shown. */
  onPhotoBroken: () => void;
  /** It is taking long enough to say so. */
  sending?: boolean;
  /** Why the mark was not withdrawn. */
  errorId?: MarkErrorId | undefined;
  onWithdraw?: (() => void) | undefined;
  /** To the page of the recipe. */
  onLeave: () => void;
}

/**
 * The complete celebration (u3 of M5, S8), in the place of the end: the cocotte and the title are where
 * they were, and its title takes the focus.
 */
export function CookDoneView({
  title,
  photo,
  onPhotoBroken,
  sending = false,
  errorId,
  onWithdraw,
  onLeave,
}: CookDoneViewProps) {
  const intl = useIntl();
  const id = useId();
  const layout = useCookLayout();
  useLayoutEffect(() => {
    if (errorId !== undefined) goToTheFoot();
  }, [errorId]);
  const notice = (
    <div key="notice" className={styles.said}>
      <Status tone={errorId === undefined ? 'info' : 'error'}>
        {errorId !== undefined ? (
          <FormattedMessage id={errorId} />
        ) : (
          sending && <FormattedMessage id="receta.quitar_marca.enviando" />
        )}
      </Status>
    </div>
  );
  const leave = (
    <div key="leave" className={styles.actions}>
      <Button size="detail" labelId="receta.volver" onClick={onLeave} />
    </div>
  );
  return (
    <div className={styles.screen} onKeyDown={ignoreHeldKey}>
      <div className={styles.group} data-done>
        <div className={styles.end}>
          <div className={styles.cocotte}>
            <Cocotte celebrates="full" />
          </div>
          <ScreenInPlace>
            <ScreenTitle
              look="display"
              tabName={intl.formatMessage({ id: 'celebrar.pestana' }, { titulo: title })}
              describedBy={`${id}-title ${id}-marked`}
            >
              <FormattedMessage id="celebrar.hecho" />
            </ScreenTitle>
          </ScreenInPlace>
        </div>
        <div className={styles.result}>
          <MarkedCard
            complete
            picture={
              photo !== null && (
                <span className={styles.photo}>
                  {photo !== undefined && <img src={photo} alt="" onError={onPhotoBroken} />}
                </span>
              )
            }
            sending={sending}
            onWithdraw={onWithdraw}
          >
            <p id={`${id}-title`} className={styles.recipe}>
              {title}
            </p>
            <MarkedLine id={`${id}-marked`} />
          </MarkedCard>
        </div>
        {/* As in the end: with its keys, the same notice wherever it goes. */}
        {layout === 'upright' ? [notice, leave] : [leave, notice]}
      </div>
    </div>
  );
}
