import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInThisContext } from 'node:vm';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The page loads this file as it is, with a plain `<script>`, so the test runs it the same way.
const SCRIPT = readFileSync(join(import.meta.dirname, '../../../public/theme.js'), 'utf8');

function run(path: string, api: string | null = 'https://api.test') {
  window.history.pushState(null, '', path);
  const script = document.createElement('script');
  if (api !== null) script.dataset['api'] = api;
  vi.spyOn(document, 'currentScript', 'get').mockReturnValue(script);
  runInThisContext(SCRIPT);
  return [...document.head.querySelectorAll('link')].map((link) => ({
    rel: link.rel,
    as: link.getAttribute('as'),
    crossOrigin: link.crossOrigin,
    href: link.href,
  }));
}

const early = (href: string) => ({ rel: 'preload', as: 'fetch', crossOrigin: 'anonymous', href });

describe('the lists that theme.js asks for early', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    // What the theme asks of the browser, which jsdom does not have.
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn() }));
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    delete window.cocottaEarlyLists;
    delete window.cocottaAccessibility;
    window.history.pushState(null, '', '/');
  });

  it('asks for the two lists of the home page, as the page will', () => {
    expect(run('/')).toEqual([
      early('https://api.test/public/recipes'),
      early('https://api.test/public/collections'),
    ]);
  });

  // The API client drops it too, and with another address the browser would ask twice.
  it('does not mind a slash at the end of the address of the API', () => {
    expect(run('/', 'https://api.test/').map(({ href }) => href)).toEqual([
      'https://api.test/public/recipes',
      'https://api.test/public/collections',
    ]);
  });

  it('says when both are here, also when one could not come', async () => {
    run('/');
    const here = vi.fn();
    void window.cocottaEarlyLists?.then(here);
    const [recipes, collections] = document.head.querySelectorAll('link');

    recipes?.dispatchEvent(new Event('load'));
    await Promise.resolve();
    expect(here).not.toHaveBeenCalled();

    collections?.dispatchEvent(new Event('error'));
    await vi.waitFor(() => {
      expect(here).toHaveBeenCalledOnce();
    });
  });

  it.each(['/sign-in', '/recipes/7', '/search'])('asks for nothing at %s', (path) => {
    expect(run(path)).toEqual([]);
    expect(window.cocottaEarlyLists).toBeUndefined();
  });

  it('asks for nothing without the address of the API', () => {
    expect(run('/', null)).toEqual([]);
  });
});
