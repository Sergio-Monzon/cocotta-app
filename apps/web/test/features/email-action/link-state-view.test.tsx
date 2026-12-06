import { fireEvent, render, screen } from '@testing-library/react';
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

/** The one title of the screen. */
function title(): string | null {
  const [heading, ...others] = screen.getAllByRole('heading', { level: 1 });
  expect(others).toEqual([]);
  return heading?.textContent ?? null;
}

// G2 § 15, c9, for a link to verify the email: «Verificar el correo» while it applies the code, when
// it could not, and once the email is verified, with «Continuar»; «El enlace del correo» when the
// link no longer serves, as for any link.
describe('LinkStateView, for a link to verify the email', () => {
  beforeEach(() => {
    vi.stubGlobal('scrollTo', vi.fn());
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('says, politely, under «Verificar el correo», that it is checking the link', () => {
    renderView({ state: 'checking', verifying: true });

    expect(title()).toBe('Verificar el correo');
    expect(message('status')).toBe('Info: comprobando el enlace…');
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('says, under «Verificar el correo», that the link could not be checked', () => {
    renderView({ state: 'unreachable', errorId: 'comun.sin_conexion', verifying: true });

    expect(title()).toBe('Verificar el correo');
    expect(message('alert')).toBe(
      'Error: sin conexión. Lo que has escrito sigue aquí: vuelve a intentarlo cuando tengas conexión.',
    );
    expect(screen.queryByRole('link')).toBeNull();
  });

  it('says that the email is verified, with «Continuar» under it', () => {
    const onContinue = vi.fn();
    renderView({ state: 'verified', onContinue });

    expect(title()).toBe('Verificar el correo');
    expect(message('status')).toBe('Hecho: tu correo está verificado.');
    const button = screen.getByRole('button', { name: 'Continuar' });
    expect(screen.getByRole('status').compareDocumentPosition(button)).toBe(
      Node.DOCUMENT_POSITION_FOLLOWING,
    );
    expect(screen.queryByRole('link')).toBeNull();
    expect(onContinue).not.toHaveBeenCalled();

    fireEvent.click(button);

    expect(onContinue).toHaveBeenCalledOnce();
  });

  // G2 § 0.5: the answer, in the same live regions as the check, so that it is announced.
  it.each([
    [
      'verified',
      { state: 'verified', onContinue: () => undefined },
      'status',
      'Hecho: tu correo está verificado.',
      'Verificar el correo',
    ],
    [
      'unusable',
      { state: 'unusable', againHref: '/verify-email' },
      'alert',
      UNUSABLE,
      'El enlace del correo',
    ],
  ] as const)(
    'keeps the same live regions from checking to %s',
    (_answer, props, role, text, heading) => {
      const { rerender } = renderView({ state: 'checking', verifying: true });
      const regions = [...screen.getAllByRole('status'), ...screen.getAllByRole('alert')];

      rerender(
        <AppIntlProvider>
          <ScreenFocus>
            <LinkStateView {...props} />
          </ScreenFocus>
        </AppIntlProvider>,
      );

      expect([...screen.getAllByRole('status'), ...screen.getAllByRole('alert')]).toEqual(regions);
      expect(message(role)).toBe(text);
      expect(title()).toBe(heading);
    },
  );
});
