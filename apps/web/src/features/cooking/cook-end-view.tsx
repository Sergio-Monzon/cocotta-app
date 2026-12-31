import { useId } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { Cocotte } from '../../shared/ui/atoms/cocotte/cocotte';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import styles from './cook.module.css';
import { useMoreBelow } from './use-more-below';

interface CookEndViewProps {
  /** The title of the recipe, which is only heard: the screen shows nothing of it. */
  title: string;
  /** To the last step. */
  onBack: () => void;
  /** To the page of the recipe. */
  onLeave: () => void;
}

/**
 * The end of «Cocinar ahora» (u2 of M5). Nothing takes the place of «Terminar», so that a second tap on it
 * does nothing. Marking the recipe as cooked comes later.
 */
export function CookEndView({ title, onBack, onLeave }: CookEndViewProps) {
  const intl = useIntl();
  const id = useId();
  const { end, more } = useMoreBelow();
  return (
    <div className={styles.screen}>
      <div className={styles.group}>
        <div className={styles.end}>
          <div className={styles.cocotte}>
            <Cocotte />
          </div>
          <ScreenTitle
            look="display"
            tabName={intl.formatMessage({ id: 'cocinar.fin.pestana' }, { titulo: title })}
            describedBy={id}
          >
            <FormattedMessage id="cocinar.fin.titulo" />
          </ScreenTitle>
          <p id={id} hidden>
            {title}
          </p>
        </div>
        <div className={styles.actions}>
          <Button size="detail" labelId="receta.volver" onClick={onLeave} />
        </div>
      </div>
      <div className={styles.navigation} data-more={more}>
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
      </div>
      <div ref={end} />
    </div>
  );
}
