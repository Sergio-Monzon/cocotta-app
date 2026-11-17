import { render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { describe, expect, it } from 'vitest';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { Link } from '../../../../../src/shared/ui/atoms/link/link';

function renderLink(link: ReactElement) {
  render(<AppIntlProvider>{link}</AppIntlProvider>);
  return screen.getByRole('link');
}

// G2 § 0.2 and § 0.5: a link goes somewhere, in the color of links, and is a control like any other.
describe('Link', () => {
  it('is a link, named with a text from the catalog', () => {
    renderLink(<Link href="/explorar" labelId="onboarding.saltar" />);

    expect(screen.getByRole('link', { name: 'Saltar' })).toBeDefined();
  });

  it('goes where it points', () => {
    expect(
      renderLink(<Link href="/explorar" labelId="onboarding.saltar" />).getAttribute('href'),
    ).toBe('/explorar');
  });

  it('formats its text with the values that it receives', () => {
    renderLink(
      <Link href="#comentar" labelId="celebrar.comentar.enlace" values={{ autoria: 'propia' }} />,
    );

    expect(screen.getByRole('link', { name: '¿Quieres contar cómo te ha salido?' })).toBeDefined();
  });

  it('can be reached with the keyboard', () => {
    const link = renderLink(<Link href="/explorar" labelId="onboarding.saltar" />);

    link.focus();

    expect(document.activeElement).toBe(link);
  });

  // G2 asks a link that leaves the app for its icon and for a name that says so. Until the catalog
  // has that text, no link opens anything else without saying it.
  it('opens in the same place, never in a new window without saying so', () => {
    expect(
      renderLink(<Link href="/explorar" labelId="onboarding.saltar" />).hasAttribute('target'),
    ).toBe(false);
  });
});
