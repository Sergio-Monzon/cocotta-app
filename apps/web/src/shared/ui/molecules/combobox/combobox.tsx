import { useId, useState, type KeyboardEvent } from 'react';
import { useIntl } from 'react-intl';

import type { MessageId } from '../../../i18n/message-ids';
import fieldStyles from '../text-field/text-field.module.css';
import styles from './combobox.module.css';

/** One option of the list. */
export interface ComboboxOption {
  /** Tells it apart from the others while the list changes. */
  readonly key: string;
  readonly text: string;
  /** A line under it that tells more, such as the other name that found it. */
  readonly note?: string | undefined;
}

interface ComboboxProps {
  /** The id in the catalog of its label, which is its accessible name. */
  labelId: MessageId;
  /** The id of the help text under it, which describes it. */
  helpId?: MessageId;
  /** What is written. */
  value: string;
  onChange: (value: string) => void;
  /** What fits it. With none, there is no list. */
  options: readonly ComboboxOption[];
  /** Receives the place of the option that a person chose. */
  onChoose: (index: number) => void;
  maxLength?: number;
  /** What a screen reader hears when the options change, such as how many there are. */
  announcement: string;
}

/**
 * A field that suggests while a person writes, with the pattern `combobox` of the ARIA guide (G2
 * § 16, rc10): the arrows go through the list, round the ends, Enter chooses the one marked, and
 * Escape closes the list before it closes the sheet. The focus never leaves the field, so what is
 * written can always go on. The marked option is also told by `aria-selected` and by a bar, and not
 * only by its color.
 */
export function Combobox({
  labelId,
  helpId,
  value,
  onChange,
  options,
  onChoose,
  maxLength,
  announcement,
}: ComboboxProps) {
  const intl = useIntl();
  const id = useId();
  const [marked, setMarked] = useState<string>();
  const [closed, setClosed] = useState(false);
  const open = options.length > 0 && !closed;
  // By its key, so that a list that changes never leaves the mark on another option.
  const at = open ? options.findIndex(({ key }) => key === marked) : -1;
  const optionId = (index: number) => `${id}-option-${String(index)}`;

  function onKeyDown(event: KeyboardEvent<HTMLInputElement>) {
    // An input method is choosing a character with these same keys.
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Escape' && open) {
      // Without it, the browser also closes the sheet that holds the field.
      event.preventDefault();
      setClosed(true);
      return;
    }
    if (event.key === 'Enter') {
      // The field never sends the form around it.
      event.preventDefault();
      if (at !== -1) onChoose(at);
      return;
    }
    const step = { ArrowDown: 1, ArrowUp: -1 }[event.key];
    if (step === undefined || options.length === 0) return;
    event.preventDefault();
    setClosed(false);
    const from = at === -1 && step === -1 ? 0 : at;
    setMarked(options[(from + step + options.length) % options.length]?.key);
  }

  return (
    <div className={fieldStyles.field}>
      <label htmlFor={id} className={fieldStyles.label}>
        {intl.formatMessage({ id: labelId })}
      </label>
      <div className={fieldStyles.control}>
        <input
          id={id}
          type="text"
          role="combobox"
          autoComplete="off"
          aria-autocomplete="list"
          aria-expanded={open}
          aria-controls={open ? `${id}-list` : undefined}
          aria-activedescendant={at === -1 ? undefined : optionId(at)}
          aria-describedby={helpId === undefined ? undefined : `${id}-help`}
          className={fieldStyles.input}
          value={value}
          maxLength={maxLength}
          onChange={(event) => {
            setClosed(false);
            setMarked(undefined);
            onChange(event.target.value);
          }}
          onKeyDown={onKeyDown}
        />
      </div>
      {helpId !== undefined && (
        <p id={`${id}-help`} className={fieldStyles.help}>
          {intl.formatMessage({ id: helpId })}
        </p>
      )}
      <p role="status" className={fieldStyles.hiddenLabel}>
        {announcement}
      </p>
      {open && (
        <ul
          id={`${id}-list`}
          role="listbox"
          aria-label={intl.formatMessage({ id: labelId })}
          className={styles.list}
        >
          {options.map((option, index) => (
            // The keyboard reaches it through the field, as the pattern asks.
            <li
              key={option.key}
              id={optionId(index)}
              role="option"
              aria-selected={index === at}
              className={styles.option}
              // The focus stays in the field.
              onMouseDown={(event) => {
                event.preventDefault();
              }}
              onClick={() => {
                onChoose(index);
              }}
            >
              <span>{option.text}</span>
              {option.note !== undefined && <span className={styles.note}>{option.note}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
