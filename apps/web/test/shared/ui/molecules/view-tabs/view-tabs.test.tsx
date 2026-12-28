import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Router } from 'wouter';
import { memoryLocation } from 'wouter/memory-location';

import { AppIntlProvider } from '../../../../../src/shared/i18n/app-intl-provider';
import { ViewTabs } from '../../../../../src/shared/ui/molecules/view-tabs/view-tabs';
import { moduleCss, rulesOf } from '../../page-styles';

function open(current: string) {
  const location = memoryLocation({ path: current, record: true });
  render(
    <AppIntlProvider>
      <Router hook={location.hook}>
        <ViewTabs
          name="@marta_cocina"
          current={current}
          views={[
            { href: '/one', labelId: 'perfil.recetas', values: { n: 12 } },
            { href: '/two', labelId: 'perfil.colecciones', values: { n: 3 } },
          ]}
        />
      </Router>
    </AppIntlProvider>,
  );
  return { location, nav: screen.getByRole('navigation', { name: '@marta_cocina' }) };
}

const declared = (selector: string) =>
  rulesOf(moduleCss('molecules/view-tabs/view-tabs.module.css')).find(
    (rule) => rule.selector === selector && rule.media === undefined,
  )?.style;

// The two views of a profile (D-PROFILETABS): links that look like tabs, since each one has an address.
describe('ViewTabs', () => {
  // How it goes back and forth is tested with the page that asks for it, Explorar.
  it('gives the second view an entry of its own when «Atrás» has to go to the first', () => {
    const location = memoryLocation({ path: '/one', record: true });
    render(
      <AppIntlProvider>
        <Router hook={location.hook}>
          <ViewTabs
            name="Explorar"
            current="/one"
            backToFirst
            views={[
              { href: '/one', labelId: 'explorar.recetas' },
              { href: '/two', labelId: 'explorar.colecciones' },
            ]}
          />
        </Router>
      </AppIntlProvider>,
    );

    fireEvent.click(screen.getByRole('link', { name: 'Colecciones' }));

    expect(location.history).toEqual(['/one', '/two']);
  });

  it('is a named landmark with a link per view, and no tab list', () => {
    const { nav } = open('/one');

    expect(within(nav).queryByRole('tab')).toBeNull();
    expect(
      within(nav)
        .getAllByRole('link')
        .map((link) => [
          link.textContent,
          link.getAttribute('href'),
          link.getAttribute('aria-current'),
        ]),
    ).toEqual([
      ['Recetas (12)', '/one', 'page'],
      ['Colecciones (3)', '/two', null],
    ]);
  });

  // «Atrás» leaves the page, whatever views the person went through.
  it('changes the view in the same entry of the history', () => {
    const { location, nav } = open('/one');

    fireEvent.click(within(nav).getByRole('link', { name: 'Colecciones (3)' }));

    expect(location.history).toEqual(['/two']);
  });

  it('marks the open one with a bar and a heavier text, and not only with the color', () => {
    const current = declared('.tab[aria-current="page"]');

    expect(current?.getPropertyValue('border-color')).toBe('var(--cc-color-brand-primary-text)');
    expect(current?.getPropertyValue('font-weight')).toBe('var(--cc-font-weight-extrabold)');
  });

  it('puts one under the other with large text, so that no name breaks', () => {
    expect(
      declared('[data-text-scale="compact"] .tabs')?.getPropertyValue('grid-template-columns'),
    ).toBe('1fr');
  });
});
