import { render, screen } from '@testing-library/react';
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
  });

  // D-ACCENTRY: the button that opens the accessibility settings is at the top right of the page,
  // after its title, in the header of the page.
  it('puts the button «Accesibilidad» in the header of the page, after its title', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => undefined)),
    );

    render(<App apiClient={createApiClient('http://api.test')} />);

    const title = screen.getByRole('heading', { level: 1 });
    const button = screen.getByRole('button', { name: 'Accesibilidad' });
    expect(title.parentElement).toBe(button.parentElement);
    expect(title.nextElementSibling).toBe(button);
    expect(title.parentElement?.className).toBe(styles.header);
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
