import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { App } from '../../src/app/app';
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
  afterEach(() => {
    vi.unstubAllGlobals();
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
