import type { ReactNode, Ref } from 'react';
import { FormattedMessage } from 'react-intl';

import { Icon } from '../../shared/ui/atoms/icon/icon';
import { LinkButton } from '../../shared/ui/atoms/link-button/link-button';
import styles from './mark-view.module.css';

interface MarkedCardProps {
  /** In the complete celebration, where it can be as wide as the screen. */
  complete?: boolean;
  /** What it shows beside its text, which never says anything that the text does not. */
  picture?: ReactNode;
  /** What it says, over «Deshacer». */
  children: ReactNode;
  /** It is taking long enough to withdraw the mark to say so. */
  sending: boolean;
  /** Absent while the page does not know of which day the mark is. */
  onWithdraw?: (() => void) | undefined;
  ref?: Ref<HTMLDivElement>;
}

/** The card of a recipe that has just been marked, in the two celebrations (f3 and u3 of M5). */
export function MarkedCard({
  complete = false,
  picture,
  children,
  sending,
  onWithdraw,
  ref,
}: MarkedCardProps) {
  return (
    <div ref={ref} className={styles.card} data-complete={complete}>
      {picture}
      <div className={styles.content}>
        {children}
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

/** «Marcada como cocinada», with its icon. The `id` is the one of its text. */
export function MarkedLine({ id }: { id: string }) {
  return (
    <p className={styles.done}>
      <Icon name="cocinada" />
      <span id={id}>
        <FormattedMessage id="celebrar.marcada" />
      </span>
    </p>
  );
}
