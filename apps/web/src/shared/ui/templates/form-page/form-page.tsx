import type { ReactNode } from 'react';
import { FormattedMessage, useIntl } from 'react-intl';

import { CodedError } from '../../../errors/coded-error';
import { CODES } from '../../../errors/codes';
import type { MessageId } from '../../../i18n/message-ids';
import { ScreenTitle } from '../../screen/screen-focus';
import styles from './form-page.module.css';

/** The values of an ICU message. */
type Values = Record<string, string | number>;

interface FormPageProps {
  /**
   * The id in the catalog of the title of the screen, its one `h1`, which takes the focus when the
   * screen arrives after another one (ADR-0012).
   */
  titleId: MessageId;
  titleValues?: Values;
  /** The id of the lead under the title, in `body` and `text.secondary`, as 17a. Optional. */
  leadId?: MessageId | undefined;
  leadValues?: Values;
  /** The lead itself, for one whose message has marks of its own, instead of `leadId`. */
  lead?: ReactNode;
  /** A picture beside the title and the lead, such as the avatar of whoever the page is about. */
  picture?: ReactNode;
  /** The groups of the page, each a `FormPageGroup`, in the order of the screen. */
  children: ReactNode;
}

/**
 * The template of a form page of G2 § 15 (D-FORMLAYOUT and D-FORMPAGE), such as signing in (c1) or
 * the minimal settings: the title of the screen, an optional lead, and the groups of the page, the
 * fields first and, at the end, the primary button and the links. One centered column, at most
 * `form.max-width` wide, with `space.gutter` on each side; `space.stack-xl` between groups.
 *
 * It is a layout, with no data and no state. It adds no landmark, since `app.tsx` already gives the
 * page its `main`, and no `<form>`: the screen wraps it in its own, and handles what sending it does.
 * A title that the catalog leaves empty would give the screen an `h1` with no name to take the
 * focus, so it throws `FORM_PAGE_TITLE_EMPTY`.
 */
export function FormPage({
  titleId,
  titleValues,
  leadId,
  leadValues,
  lead = leadId === undefined ? undefined : (
    <FormattedMessage id={leadId} {...(leadValues && { values: leadValues })} />
  ),
  picture,
  children,
}: FormPageProps) {
  const intl = useIntl();
  const title = intl.formatMessage({ id: titleId }, titleValues);
  // A `select` of the catalog gives no text for a value that it does not know (`other {}`).
  if (title.trim() === '') throw new CodedError(CODES.FORM_PAGE_TITLE_EMPTY);

  return (
    <div className={styles.page}>
      <div
        className={[styles.intro, picture !== undefined && styles.pictured]
          .filter(Boolean)
          .join(' ')}
      >
        {picture}
        <ScreenTitle>{title}</ScreenTitle>
        {lead !== undefined && <p className={styles.lead}>{lead}</p>}
      </div>
      {children}
    </div>
  );
}

/**
 * A group of a form page (G2 § 15): each section of the settings (c10) and, in the other forms, the
 * block of the fields and the block of the buttons and the links at the end. What it holds is
 * `space.stack-lg` apart, and takes the width of the column, as a field or a button of 52 does on
 * G2's board; a link keeps its own width, at the start.
 */
export function FormPageGroup({ children }: { children: ReactNode }) {
  return <div className={styles.group}>{children}</div>;
}
