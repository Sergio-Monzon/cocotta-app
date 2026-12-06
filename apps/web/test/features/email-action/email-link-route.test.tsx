import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Route, Router } from 'wouter';

import type { EmailLink } from '../../../src/features/email-action/email-link';
import { EmailLinkRoute } from '../../../src/features/email-action/email-link-route';

const CODE = 'oob-code-sentinel-5a4b3c';
/** The link of an email for `mode`, with more parameters than c9 reads. */
function linkFor(mode: 'resetPassword' | 'verifyEmail'): string {
  return `/auth/action?mode=${mode}&oobCode=${CODE}&continueUrl=https%3A%2F%2Fevil.example%2F`;
}
const LINK = linkFor('resetPassword');

/** What the screen of c9 receives, and the address of the page at the moment it first renders. */
const shown = vi.fn<(link: EmailLink, address: string) => void>();

function Screen({ link }: { link: EmailLink }) {
  shown(link, `${window.location.pathname}${window.location.search}${window.location.hash}`);
  return <p>{link.mode}</p>;
}

/** c9 at `address`, in the browser's own history, as a person arrives from the email. */
function openAt(address: string) {
  window.history.replaceState(null, '', address);
  const entries = window.history.length;
  const view = render(
    <Router>
      <Route path="/auth/action">
        <EmailLinkRoute>{(link) => <Screen link={link} />}</EmailLinkRoute>
      </Route>
      <Route path="/sign-in">
        <p>Sign-in screen</p>
      </Route>
    </Router>,
  );
  return { entries, ...view };
}

// ADR-0011, «Los enlaces del correo»: the one-time code of the link never stays in the address bar
// or in the history. c9 reads it on arrival, keeps it in memory, and takes the place of the entry of
// the link with `/auth/action` alone, before its screen, which loads apart, is even asked for.
describe('EmailLinkRoute', () => {
  afterEach(() => {
    shown.mockClear();
    window.history.replaceState(null, '', '/');
  });

  it.each(['resetPassword', 'verifyEmail'] as const)(
    'drops the query of a link to %s from the address, in place of its entry in the history',
    (mode) => {
      const { entries } = openAt(linkFor(mode));

      expect(`${window.location.pathname}${window.location.search}`).toBe('/auth/action');
      expect(window.location.href).not.toContain(CODE);
      expect(window.history.length).toBe(entries);
    },
  );

  it.each(['resetPassword', 'verifyEmail'] as const)(
    'gives the screen the link to %s, which it read before, only once the address has lost it',
    (mode) => {
      openAt(`${linkFor(mode)}#fragment`);

      expect(shown).toHaveBeenCalled();
      for (const [link, address] of shown.mock.calls) {
        expect(link).toEqual({ mode, code: CODE });
        expect(address).toBe('/auth/action');
      }
    },
  );

  it('keeps the link it read when the page renders again', () => {
    const { rerender } = openAt(LINK);

    rerender(
      <Router>
        <Route path="/auth/action">
          <EmailLinkRoute>{(link) => <Screen link={link} />}</EmailLinkRoute>
        </Route>
      </Router>,
    );

    expect(shown.mock.calls.at(-1)?.[0]).toEqual({ mode: 'resetPassword', code: CODE });
  });

  // The person reloads c9 once its address has lost the code: the link cannot be read again.
  it('gives the error state at once to the address without a link, and changes nothing', () => {
    const { entries } = openAt('/auth/action');

    expect(screen.getByText('unusable')).toBeDefined();
    expect(window.location.pathname).toBe('/auth/action');
    expect(window.history.length).toBe(entries);
  });

  // `continueUrl` is never followed: the page stays on c9.
  it('goes nowhere else', async () => {
    openAt(LINK);
    await act(async () => {
      await new Promise((resolve) => {
        setTimeout(resolve, 0);
      });
    });

    expect(window.location.origin).toBe('http://localhost:3000');
    expect(window.location.pathname).toBe('/auth/action');
    expect(screen.queryByText('Sign-in screen')).toBeNull();
  });
});
