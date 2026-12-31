import { useId } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { Button } from '../../shared/ui/atoms/button/button';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import styles from './cook.module.css';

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
 * does nothing. Marking the recipe as cooked and the cocotte come later.
 */
export function CookEndView({ title, onBack, onLeave }: CookEndViewProps) {
  const intl = useIntl();
  const id = useId();
  return (
    <div className={styles.screen}>
      <div className={styles.end}>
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
      <div className={styles.navigation}>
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
  );
}
