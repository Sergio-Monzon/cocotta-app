import { useId, useRef, type KeyboardEvent } from 'react';
import { useIntl } from 'react-intl';

import { CodedError } from '../../../errors/coded-error';
import { CODES } from '../../../errors/codes';
import type { MessageId } from '../../../i18n/message-ids';
import styles from './onboarding-options.module.css';

/** One option of the question: its value for the page, and its texts from the catalog. */
export interface OnboardingOption {
  /** What the page receives when it is chosen, such as `gusto`. */
  value: string;
  /** The id of its title in the catalog, which is also its accessible name. */
  labelId: MessageId;
  /** The id of its help text, under the title, which describes it. */
  helpId?: MessageId;
  /** The values of the ICU messages of its title and its help text, such as `{ o: 'gusto' }`. */
  values?: Record<string, string | number>;
}

interface OnboardingOptionsProps {
  /** The id of what asks the question, the title of the screen, which names the group. */
  'aria-labelledby': string;
  /** The options, in their fixed order and with the same weight (E10). */
  options: readonly OnboardingOption[];
  /** The value of the chosen option. None until the person chooses: G2 never preselects one. */
  value?: string;
  /** Receives the value of the option that a press or an arrow key chooses. */
  onChange?: (value: string) => void;
  /**
   * Looks inactive and says so, but keeps the focus, and nothing that is pressed chooses, like
   * every focusable inactive control of G2 (D-INACTIVE).
   */
  inactive?: boolean;
}

/** The arrow keys of a radio group, and where each one moves (WAI-ARIA, «Radio Group»). */
const STEPS = new Map([
  ['ArrowDown', 1],
  ['ArrowRight', 1],
  ['ArrowUp', -1],
  ['ArrowLeft', -1],
]);

/**
 * The options of the question of G2's onboarding (G2 § 0.2 and § 4, PR-17; the board's `.opt` and
 * 17a-17b): a required radio group, named by the question of the screen, with one card per option.
 * The chosen one has a wider border in the brand and a dot, so it never depends on color. As in a
 * native radio group, the Tab key stops once in the group, on the chosen option or, while there is
 * none, on the first, and the arrows move between the options and choose. G2 puts the error of an
 * unanswered question in the footer, above «Continuar», so the options have no error look. With no
 * options it throws `ONBOARDING_OPTIONS_EMPTY`, and with an option whose title the catalog leaves
 * empty, `ONBOARDING_OPTION_UNNAMED`: a required question with no answer, or a radio with no name,
 * would only reach a person as a question that cannot be answered.
 */
export function OnboardingOptions({
  'aria-labelledby': labelledBy,
  options,
  value,
  onChange,
  inactive = false,
}: OnboardingOptionsProps) {
  const intl = useIntl();
  const id = useId();
  const radios = useRef<(HTMLButtonElement | null)[]>([]);
  if (options.length === 0) throw new CodedError(CODES.ONBOARDING_OPTIONS_EMPTY);
  const titles = options.map((option) => {
    const title = intl.formatMessage({ id: option.labelId }, option.values);
    // A `select` of the catalog gives no text for a value that it does not know (`other {}`).
    if (title.trim() === '') throw new CodedError(CODES.ONBOARDING_OPTION_UNNAMED);
    return title;
  });
  const chosen = options.findIndex((option) => option.value === value);
  const tabStop = Math.max(chosen, 0);

  function choose(index: number) {
    const option = options[index];
    if (inactive || index === chosen || option === undefined) return;
    onChange?.(option.value);
  }

  function move(event: KeyboardEvent<HTMLButtonElement>, index: number) {
    const step = STEPS.get(event.key);
    if (step === undefined) return;
    event.preventDefault();
    const next = (index + step + options.length) % options.length;
    radios.current[next]?.focus();
    choose(next);
  }

  return (
    <div
      role="radiogroup"
      aria-labelledby={labelledBy}
      aria-required="true"
      className={styles.group}
    >
      {options.map((option, index) => {
        const titleId = `${id}-${String(index)}-title`;
        const helpId = `${id}-${String(index)}-help`;
        return (
          <button
            key={option.value}
            ref={(node) => {
              radios.current[index] = node;
            }}
            type="button"
            role="radio"
            aria-checked={index === chosen}
            aria-labelledby={titleId}
            aria-describedby={option.helpId === undefined ? undefined : helpId}
            aria-disabled={inactive || undefined}
            tabIndex={index === tabStop ? 0 : -1}
            className={styles.option}
            onClick={() => {
              choose(index);
            }}
            onKeyDown={(event) => {
              move(event, index);
            }}
          >
            <span className={styles.mark} aria-hidden="true">
              <span className={styles.dot} />
            </span>
            <span className={styles.texts}>
              <span id={titleId} className={styles.title}>
                {titles[index]}
              </span>
              {option.helpId !== undefined && (
                <span id={helpId} className={styles.help}>
                  {intl.formatMessage({ id: option.helpId }, option.values)}
                </span>
              )}
            </span>
          </button>
        );
      })}
    </div>
  );
}
