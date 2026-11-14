import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { ApiStatusView } from '../../../src/features/api-status/api-status-view';
import { AppIntlProvider } from '../../../src/shared/i18n/app-intl-provider';

function renderView(apiStatus: Parameters<typeof ApiStatusView>[0]['apiStatus']) {
  render(
    <AppIntlProvider>
      <ApiStatusView apiStatus={apiStatus} />
    </AppIntlProvider>,
  );
}

// Text, not color, is what tells the states apart: the `.claude/rules/web.md` rule that nothing
// is said with color alone. The prefix comes from G1: «Info:», «Hecho:» or «Error:».
describe('ApiStatusView', () => {
  it('says that it is checking, in a polite live region', () => {
    renderView({ state: 'loading' });

    expect(screen.getByRole('status').textContent).toBe('Info: comprobando si la API responde…');
  });

  it('shows the answer that it receives', () => {
    renderView({ state: 'available', status: 'ok' });

    expect(screen.getByRole('status').textContent).toBe('Hecho: la API responde: ok.');
  });

  it('sets the prefix apart, as the catalog marks it', () => {
    renderView({ state: 'unavailable' });

    expect(screen.getByRole('alert').querySelector('strong')?.textContent).toBe('Error:');
  });

  // G1 § 3.4: besides the prefix, each state has an icon with a shape of its own.
  it('draws a different icon for each state, hidden because the prefix already names it', () => {
    const drawings = (['loading', 'available', 'unavailable'] as const).map((state) => {
      const { container, unmount } = render(
        <AppIntlProvider>
          <ApiStatusView apiStatus={state === 'available' ? { state, status: 'ok' } : { state }} />
        </AppIntlProvider>,
      );
      const svg = container.querySelector('svg');
      expect(svg?.getAttribute('aria-hidden'), state).toBe('true');
      const drawing = svg?.innerHTML;
      unmount();
      return drawing;
    });

    expect(new Set(drawings).size).toBe(3);
  });

  it('announces the failure at once, and says what to do', () => {
    renderView({ state: 'unavailable' });

    expect(screen.getByRole('alert').textContent).toBe(
      'Error: no hemos podido conectar con la API. Comprueba que está en marcha y recarga la página.',
    );
  });
});
