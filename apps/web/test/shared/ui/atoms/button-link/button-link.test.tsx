import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { ButtonLink } from '../../../../../src/shared/ui/atoms/button-link/button-link';
import buttonStyles from '../../../../../src/shared/ui/atoms/button/button.module.css';

function renderLinks() {
  const location = memoryLocation({ path: '/recipes', record: true });
  render(
    <AppIntlProvider>
      <Router hook={location.hook}>
        <ButtonLink href="/recipes/new" labelId="recetas.nueva" icon="plus" size="detail" />
        <ButtonLink href="/recipes/1/edit" labelId="receta.editar" variant="secondary" />
      </Router>
    </AppIntlProvider>,
  );
  return location;
}

// G2 § 0.2 and § 16: it looks like a button and opens a screen, so it is a link.
describe('ButtonLink', () => {
  it('opens its screen through the router, and is no button', () => {
    const location = renderLinks();

    const loads = fireEvent.click(screen.getByRole('link', { name: 'Nueva receta' }));

    expect(loads).toBe(false);
    expect(location.history).toEqual(['/recipes', '/recipes/new']);
    expect(screen.queryByRole('button')).toBeNull();
  });

  it('takes the look of the button, primary unless it is told otherwise', () => {
    renderLinks();

    const { button, primary, secondary, min, detail } = buttonStyles;
    const create = screen.getByRole('link', { name: 'Nueva receta' });
    expect(create.className).toBe([button, primary, detail].join(' '));
    expect(create.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    const edit = screen.getByRole('link', { name: 'Editar' });
    expect(edit.className).toBe([button, secondary, min].join(' '));
    expect(edit.querySelector('svg')).toBeNull();
  });
});
