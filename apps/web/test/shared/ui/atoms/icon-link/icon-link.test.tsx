import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import iconButtonStyles from '../../../../../src/shared/ui/atoms/icon-button/icon-button.module.css';
import { IconLink } from '../../../../../src/shared/ui/atoms/icon-link/icon-link';

/** «Perfil» on a page at `/`, with the location in memory, which records where it goes. */
function renderProfile() {
  const location = memoryLocation({ path: '/', record: true });
  render(
    <AppIntlProvider>
      <Router hook={location.hook}>
        <IconLink href="/settings" name="user" labelId="nav.perfil" />
      </Router>
    </AppIntlProvider>,
  );
  return location;
}

// G2 § 0.2 and § 15, c16: «Perfil» is the header icon button with the icon `user`, but it opens
// another screen, so it is a link and not a button (the open point of G2 § 15, D-SETTINGSMIN).
describe('IconLink', () => {
  it('is a link named from the catalog, with its Lucide icon, and no button', () => {
    renderProfile();

    const link = screen.getByRole('link', { name: 'Perfil' });
    expect(link.tagName).toBe('A');
    expect(link.getAttribute('href')).toBe('/settings');
    expect(link.querySelector('svg')?.classList.contains('lucide-user')).toBe(true);
    expect(screen.queryByRole('button')).toBeNull();
  });

  // ADR-0012: a link to a screen of the app changes the screen through the router, with no new load.
  it('opens its screen through the router, without loading the page again', () => {
    const location = renderProfile();

    const loads = fireEvent.click(screen.getByRole('link', { name: 'Perfil' }));

    expect(loads).toBe(false);
    expect(location.history).toEqual(['/', '/settings']);
  });

  // D-HEADERICON and D-HEADERICONSTATE: the same button of 44 × 44, its states and its focus ring,
  // from the very rules of the header icon button, so that the two can never drift apart.
  it('takes the look and the states of the header icon button', () => {
    renderProfile();

    expect(screen.getByRole('link', { name: 'Perfil' }).className).toBe(iconButtonStyles.button);
  });
});
