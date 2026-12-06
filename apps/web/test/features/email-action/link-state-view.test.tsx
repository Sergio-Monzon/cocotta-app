import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import {
  LinkStateView,
  type LinkStateViewProps,
} from '../../../src/features/email-action/link-state-view';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';
import { ScreenFocus } from '../../../src/shared/ui/screen/screen-focus';

const UNUSABLE = 'Error: este enlace ya no sirve: puede que se haya usado o que haya caducado.';

function renderView(props: LinkStateViewProps) {
  return render(
    <AppIntlProvider>
      <ScreenFocus>
        <LinkStateView {...props} />
      </ScreenFocus>
    </AppIntlProvider>,
  );
}

/** The text of the message, in whichever of its two live regions it is. */
function message(role: 'status' | 'alert'): string | undefined {
  return screen
    .getAllByRole(role)
    .map((region) => region.textContent)
    .find((text) => text !== '');
}

// G2 § 15, c9: «El enlace del correo» while it checks the code, and when the link no longer serves,
// with «Pedir otro enlace».
describe('LinkStateView', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('has «El enlace del correo» as the one title of the screen', () => {
    renderView({ state: 'checking' });

    expect(screen.getAllByRole('heading', { level: 1 }).map((h) => h.textContent)).toEqual([
      'El enlace del correo',
    ]);
  });

  it('says, politely, that it is checking the link, with nothing to press', () => {
    renderView({ state: 'checking' });

    expect(message('status')).toBe('Info: comprobando el enlace…');
    expect(screen.queryByRole('link')).toBeNull();
    expect(screen.queryByRole('button')).toBeNull();
  });

  // AUTH-2: the same for a code used, expired or never issued.
  it('says that the link no longer serves, and leads to another one', () => {
    renderView({ state: 'unusable', againHref: '/reset-password' });

    expect(message('alert')).toBe(UNUSABLE);
    const again = screen.getByRole('link', { name: 'Pedir otro enlace' });
    expect(again.getAttribute('href')).toBe('/reset-password');
    expect(screen.getByRole('alert').compareDocumentPosition(again)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
  });

  it.each([
    [
      'comun.sin_conexion',
      'Error: sin conexión. Lo que has escrito sigue aquí: vuelve a intentarlo cuando tengas conexión.',
    ],
    [
      'comun.error_servidor',
      'Error: algo ha fallado por nuestra parte. Vuelve a intentarlo en un rato.',
    ],
  ] as const)('says %s when the link could not be checked', (errorId, text) => {
    renderView({ state: 'unreachable', errorId });

    expect(message('alert')).toBe(text);
    expect(screen.queryByRole('link')).toBeNull();
  });

  // G2 § 0.5: the same live regions from checking to its answer, so that the answer is announced.
  it('keeps the same live regions from checking to its answer', () => {
    const { rerender } = renderView({ state: 'checking' });
    const regions = [...screen.getAllByRole('status'), ...screen.getAllByRole('alert')];

    rerender(
      <AppIntlProvider>
        <ScreenFocus>
          <LinkStateView state="unusable" againHref="/reset-password" />
        </ScreenFocus>
      </AppIntlProvider>,
    );

    expect([...screen.getAllByRole('status'), ...screen.getAllByRole('alert')]).toEqual(regions);
    expect(message('alert')).toBe(UNUSABLE);
  });
});
