import { useId } from 'react';
import { FormattedMessage } from 'react-intl';

import type { MessageId } from '../../shared/i18n/message-ids';
import { Button } from '../../shared/ui/atoms/button/button';
import {
  OnboardingOptions,
  type OnboardingOption,
} from '../../shared/ui/molecules/onboarding-options/onboarding-options';
import { Status } from '../../shared/ui/molecules/status/status';
import { ScreenTitle } from '../../shared/ui/screen/screen-focus';
import type { OnboardingAnswer, SaveFailureId } from './onboarding';
import styles from './onboarding-view.module.css';

/**
 * The messages of the footer of 17a, above «Continuar» (G2 § 4): the question has no answer yet,
 * or the answer could not be saved.
 */
export type OnboardingMessageId = Extract<MessageId, 'onboarding.error'> | SaveFailureId;

export interface OnboardingViewProps {
  /** The option chosen (17b). None until the person chooses: G2 never preselects one. */
  answer?: OnboardingAnswer | undefined;
  /** While the answer is saved: «Continuar» and the options are inactive. */
  saving: boolean;
  /** The error of the footer, above «Continuar», which it describes. */
  messageId?: OnboardingMessageId | undefined;
  /** The option that a press or an arrow key chooses. */
  onChoose: (answer: OnboardingAnswer) => void;
  /**
   * «Continuar» was pressed, also while it is inactive for want of an answer, so that the screen
   * says why it cannot continue (G2 § 4, 17a). Never while the answer is saved.
   */
  onContinue: () => void;
}

/** The two answers of 17a, in their fixed order and with the same weight (G2 § 4, E10). */
const OPTIONS = [
  {
    value: 'gusto',
    labelId: 'onboarding.opcion',
    helpId: 'onboarding.opcion.ayuda',
    values: { o: 'gusto' },
  },
  {
    value: 'diario',
    labelId: 'onboarding.opcion',
    helpId: 'onboarding.opcion.ayuda',
    values: { o: 'diario' },
  },
] as const satisfies readonly (OnboardingOption & { value: OnboardingAnswer })[];

/**
 * 17a, «¿Cómo sueles cocinar?» (G2 § 4), with 17b, its state with an option chosen, and s2, the same
 * screen at 320 pt and 200 %. The question is the title of the screen, its one `h1`, and names the
 * group of options; the lead goes under it. The footer, with the message and «Continuar», stays at
 * the bottom of the page while the content scrolls, so that the error shows without scrolling at
 * any scale (E03-3). The question cannot be skipped, so «Continuar» stays inactive, but focusable,
 * until there is an answer; pressing it then says why in the footer, and the focus stays on it.
 *
 * Not the template of a form page, `FormPage`: its title has no id to name the group with, and it
 * has no fixed footer, which G2 § 4 draws for this screen alone. The column takes its measures.
 */
export function OnboardingView({
  answer,
  saving,
  messageId,
  onChoose,
  onContinue,
}: OnboardingViewProps) {
  const questionId = useId();
  const messageElementId = useId();

  return (
    <div className={styles.screen}>
      <div className={styles.content}>
        <div className={styles.intro}>
          <ScreenTitle>
            <span id={questionId}>
              <FormattedMessage id="onboarding.pregunta" />
            </span>
          </ScreenTitle>
          <p className={styles.lead}>
            <FormattedMessage id="onboarding.entradilla" />
          </p>
        </div>
        <OnboardingOptions
          aria-labelledby={questionId}
          options={OPTIONS}
          value={answer}
          inactive={saving}
          onChange={(value) => {
            const chosen = OPTIONS.find((choice) => choice.value === value);
            if (chosen !== undefined) onChoose(chosen.value);
          }}
        />
      </div>
      <div className={styles.footer}>
        {/* Always on the page, so that its live regions are there before the first message. */}
        <div className={messageId === undefined ? undefined : styles.message}>
          <Status tone="error" id={messageElementId}>
            {messageId === undefined ? undefined : <FormattedMessage id={messageId} />}
          </Status>
        </div>
        <Button
          size="detail"
          labelId="onboarding.continuar"
          inactive={answer === undefined || saving}
          aria-describedby={messageId === undefined ? undefined : messageElementId}
          onClick={onContinue}
          onInactiveClick={saving ? undefined : onContinue}
        />
      </div>
    </div>
  );
}
