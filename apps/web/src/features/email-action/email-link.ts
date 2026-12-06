// The link of an email of Identity Platform (ADR-0011, «Los enlaces del correo»). Its templates
// lead to `/auth/action` (D-ROUTES) with the parameters `mode`, what the link is for, and
// `oobCode`, its one-time code, and with others that c9 never reads, such as `continueUrl`,
// `apiKey` and `lang`. Following `continueUrl` would make c9 an open redirect: anyone can write the
// address of a link.

/** What c9 does with a link: the modes that Cocotta uses, and the error state for the rest. */
export type EmailLink =
  | { readonly mode: 'resetPassword'; readonly code: string }
  // T10.9: `{ mode: 'verifyEmail'; code }`, for the link that verifies the email.
  | { readonly mode: 'unusable' };

const UNUSABLE: EmailLink = Object.freeze({ mode: 'unusable' });

/**
 * The link in the query of the address, as wouter's `useSearch` gives it. A link without a code, or
 * with a mode that Cocotta does not use, shows the error state, as one that no longer serves.
 */
export function readEmailLink(search: string): EmailLink {
  const query = new URLSearchParams(search);
  const code = query.get('oobCode');
  if (code === null || code === '') return UNUSABLE;
  const mode = query.get('mode');
  if (mode === 'resetPassword') return { mode, code };
  // T10.9: `verifyEmail`, which c9 answers with its other screen, joins here.
  return UNUSABLE;
}
