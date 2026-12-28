import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { SessionSlotContainer } from '../../../src/features/session/session-slot-container';
import { SessionSlotView } from '../../../src/features/session/session-slot-view';
import styles from '../../../src/features/session/session-slot-view.module.css';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import type { SessionStatus } from '../../../src/shared/session/session';
import { createSession } from '../../../src/shared/session/session';
import { SessionProvider } from '../../../src/shared/session/session-provider';
import { keepSignedInMark } from '../../../src/shared/session/signed-in-mark';
import { fakeIdentity, fakeUser, settle } from '../../shared/session/fake-identity';
import { clearPageStyles, rulesOf, stylePage } from '../../shared/ui/page-styles';

const CSS = readFileSync(
  join(import.meta.dirname, '../../../src/features/session/session-slot-view.module.css'),
  'utf8',
);

/** The place of the session in the header, whatever it holds. */
function slot(container: HTMLElement): HTMLElement {
  const found = container.querySelector<HTMLElement>(`.${styles.slot ?? 'missing'}`);
  if (found === null) throw new Error('The header has no place for the session');
  return found;
}

function renderView(status: SessionStatus) {
  return render(
    <AppIntlProvider>
      <SessionSlotView status={status} />
    </AppIntlProvider>,
  );
}

// G2 § 15, c16: at the left of «Accesibilidad», «Iniciar sesión» without a session. With one, the tab
// «Perfil» of M4 took the place of its icon. Before the page knows the session, the place stays empty at that
// size, so that nothing in the header moves when it does (ADR-0011).
describe('SessionSlotView', () => {
  afterEach(clearPageStyles);

  it('keeps the place empty while the page does not know the session', () => {
    const { container } = renderView('unknown');

    expect(slot(container).childElementCount).toBe(0);
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('links to the sign-in screen without a session', () => {
    const { container } = renderView('signed-out');

    const link = screen.getByRole('link', { name: 'Iniciar sesión' });
    expect(link.getAttribute('href')).toBe('/sign-in');
    expect(slot(container).contains(link)).toBe(true);
  });

  it('offers nothing with a session', () => {
    const { container } = renderView('signed-in');

    expect(slot(container).childElementCount).toBe(0);
  });

  it.each<SessionStatus>(['unknown', 'signed-out', 'signed-in'])(
    'reserves at least the touch size, 44 × 44, when it is %s',
    (status) => {
      const { container } = renderView(status);
      stylePage(CSS, styles, { 'size.touch.min': '44px' });

      const style = getComputedStyle(slot(container));
      expect(style.minWidth).toBe('44px');
      expect(style.minHeight).toBe('44px');
    },
  );

  it('takes its size from the token of the touch size, and nothing written by hand', () => {
    const [rule] = rulesOf(CSS).filter(({ selector }) => selector === '.slot');

    expect(rule?.style.getPropertyValue('min-width')).toBe('var(--cc-size-touch-min)');
    expect(rule?.style.getPropertyValue('min-height')).toBe('var(--cc-size-touch-min)');
  });
});

describe('SessionSlotContainer', () => {
  // A recipe that cannot be shown may be the person's own: signing in brings them back to it.
  it.each([
    ['/recipes/one', '/sign-in?next=%2Frecipes%2Fone'],
    ['/', '/sign-in'],
    ['/@marta', '/sign-in'],
  ])('from %s, signs in at %s', async (path, href) => {
    const identity = fakeIdentity();
    const session = createSession(() => Promise.resolve(identity.auth));
    render(
      <AppIntlProvider>
        <SessionProvider session={session}>
          <Router hook={memoryLocation({ path }).hook}>
            <SessionSlotContainer />
          </Router>
        </SessionProvider>
      </AppIntlProvider>,
    );
    await act(settle);
    act(() => {
      identity.emit(null);
    });
    expect(screen.getByRole('link', { name: 'Iniciar sesión' }).getAttribute('href')).toBe(href);
  });

  // Where nobody has signed in, the SDK arrives last, and there is nobody to wait for (ADR-0011).
  it('offers to sign in at once on a device where nobody has', () => {
    keepSignedInMark(false);
    const session = createSession(() => Promise.resolve(fakeIdentity().auth));
    render(
      <AppIntlProvider>
        <SessionProvider session={session}>
          <SessionSlotContainer />
        </SessionProvider>
      </AppIntlProvider>,
    );

    expect(session.state().status).toBe('unknown');
    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toBeDefined();
  });

  it('follows the session of the page', async () => {
    keepSignedInMark(true);
    const identity = fakeIdentity();
    const session = createSession(() => Promise.resolve(identity.auth));
    render(
      <AppIntlProvider>
        <SessionProvider session={session}>
          <SessionSlotContainer />
        </SessionProvider>
      </AppIntlProvider>,
    );
    await act(settle);
    expect(screen.queryByRole('link')).toBeNull();

    act(() => {
      identity.emit(null);
    });
    expect(screen.getByRole('link', { name: 'Iniciar sesión' })).toBeDefined();

    act(() => {
      identity.emit(fakeUser());
    });
    expect(screen.queryByRole('link')).toBeNull();
  });
});
