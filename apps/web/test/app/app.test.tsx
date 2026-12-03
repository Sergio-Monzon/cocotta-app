import { fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { App } from '../../src/app/app';
import styles from '../../src/app/app.module.css';
import { createApiClient } from '../../src/shared/api/client';
import { CodedError } from '../../src/shared/errors/coded-error';
import type { ReportHandledError } from '../../src/shared/observability/report-errors';

/**
 * The text of the alert, once the failure is on screen. The live region is on the page from the
 * start, empty, so the test waits for the failure's text, not for the region (G2 § 0.5).
 */
async function failureShown(): Promise<string | null> {
  await screen.findByText(/no hemos podido conectar/);
  return screen.getByRole('alert').textContent;
}

/** Opens the app at `path` of jsdom's address, with an API that never answers. */
function renderAt(path: string) {
  window.history.replaceState(null, '', path);
  vi.stubGlobal(
    'fetch',
    vi.fn(() => new Promise(() => undefined)),
  );
  render(<App apiClient={createApiClient('http://api.test')} />);
}

/** «Cocotta» at the top left of every screen, the way home (D-HEADERLINK). */
function homeLink() {
  return within(screen.getByRole('banner')).getByRole('link', { name: 'Cocotta' });
}

describe('App', () => {
  beforeEach(() => {
    // What `public/theme.js` offers before the app starts, in its simplest form.
    window.cocottaAccessibility = {
      read: () => ({ theme: 'system', contrast: 'system', motion: 'system', textScale: 1 }),
      save: (choices) => choices,
    };
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    delete window.cocottaAccessibility;
    window.history.replaceState(null, '', '/');
  });

  // D-ACCENTRY: the button that opens the accessibility settings is at the top right of the page,
  // after «Cocotta», in the header of the page.
  it('puts the button «Accesibilidad» in the header of the page, after «Cocotta»', () => {
    renderAt('/');

    const home = homeLink();
    const button = screen.getByRole('button', { name: 'Accesibilidad' });
    expect(home.parentElement).toBe(button.parentElement);
    expect(home.nextElementSibling).toBe(button);
    expect(home.parentElement?.className).toBe(styles.header);
  });

  // D-HEADERLINK: «Cocotta» in the header is a link to the home page and no longer a title. Each
  // screen has one `h1`, its own, and the home page's is «Cocotta».
  describe('at the home page', () => {
    it('has one title, «Cocotta», in its main content', () => {
      renderAt('/');

      const titles = screen.getAllByRole('heading', { level: 1 });
      expect(titles.map((title) => title.textContent)).toEqual(['Cocotta']);
      expect(within(screen.getByRole('main')).getByRole('heading', { level: 1 })).toBe(titles[0]);
    });

    it('links «Cocotta» in the header to the home page, without making it a title', () => {
      renderAt('/');

      expect(homeLink().getAttribute('href')).toBe('/');
      expect(within(screen.getByRole('banner')).queryByRole('heading')).toBeNull();
    });

    // A screen reader finds the header and the main content as two landmarks, side by side.
    it('keeps the header out of the main content', () => {
      renderAt('/');

      expect(screen.getByRole('main').contains(screen.getByRole('banner'))).toBe(false);
    });

    // As the browser does with a link to the page that is open: it neither loads the page again nor
    // adds the same page to the history, so «Atrás» never stays on it.
    it('stays when «Cocotta» is pressed, with no new load and no new entry in the history', () => {
      renderAt('/');
      const entries = window.history.length;

      const loads = fireEvent.click(homeLink());

      expect(loads).toBe(false);
      expect(window.location.pathname).toBe('/');
      expect(window.history.length).toBe(entries);
    });

    it('leaves the focus where it is on the first load', () => {
      renderAt('/');

      expect(document.activeElement).toBe(document.body);
    });
  });

  // ADR-0012: there is no text and no sheet of G2 for a page that does not exist, so an address that
  // the app does not know takes the person home, in place of that address.
  describe('at an address that it does not know', () => {
    it('shows the home page, in place of that address in the history', () => {
      window.history.replaceState(null, '', '/');
      const entries = window.history.length;

      renderAt('/no/such/page');

      expect(window.location.pathname).toBe('/');
      expect(window.history.length).toBe(entries);
      expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Cocotta');
    });

    it('leaves the focus where it is, because that is still the first load', () => {
      renderAt('/no/such/page');

      expect(document.activeElement).toBe(document.body);
    });
  });

  it('keeps the page on screen when the API is unreachable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new TypeError('Failed to fetch'))),
    );

    render(<App apiClient={createApiClient('http://api.test')} />);

    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Cocotta');
    expect(await failureShown()).toContain('no hemos podido conectar');
    expect(screen.getByRole('main')).toBeDefined();
  });

  it('hands its reporter of errors to the status of the API', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(Response.json({ status: 'down' }))),
    );
    const reportError = vi.fn<ReportHandledError>();

    render(<App apiClient={createApiClient('http://api.test')} reportError={reportError} />);
    await failureShown();

    expect(reportError).toHaveBeenCalledWith(expect.any(CodedError));
  });
});
