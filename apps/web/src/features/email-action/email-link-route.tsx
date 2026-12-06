import { useLayoutEffect, useState, type ReactNode } from 'react';
import { useLocation, useSearch } from 'wouter';

import { AUTH_ACTION_PATH } from '../sign-in/return-path';
import { readEmailLink, type EmailLink } from './email-link';

interface EmailLinkRouteProps {
  /** The screen of c9, which receives the link once the address has lost it. */
  children: (link: EmailLink) => ReactNode;
}

/**
 * The arrival at c9 (ADR-0011): it reads the link from the query of the address once, and keeps it
 * in memory, and then takes the place of the entry of the link in the history with `/auth/action`
 * alone. The one-time code never stays in the address bar or in the history, and the requests that
 * follow, such as the screen of c9, which loads apart, never carry it in their `Referer`. It goes
 * in the JavaScript of entry, so that it does not wait for that screen.
 *
 * Before the first paint, in a layout effect, and only then does it show the screen: whatever it
 * renders, and whatever it asks for, comes after the address lost the code.
 */
export function EmailLinkRoute({ children }: EmailLinkRouteProps) {
  const search = useSearch();
  const [, navigate] = useLocation();
  const [link] = useState(() => readEmailLink(search));
  const [dropped, setDropped] = useState(search === '');

  useLayoutEffect(() => {
    if (search !== '') navigate(AUTH_ACTION_PATH, { replace: true });
    setDropped(true);
  }, [search, navigate]);

  return dropped ? children(link) : null;
}
