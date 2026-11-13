import { render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { App } from '../../src/app/app';
import { createApiClient } from '../../src/shared/api/client';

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
    expect((await screen.findByRole('alert')).textContent).toContain('no hemos podido conectar');
    expect(screen.getByRole('main')).toBeDefined();
  });
});
