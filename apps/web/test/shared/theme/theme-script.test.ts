import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInThisContext } from 'node:vm';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// The page loads this file as it is, with a plain `<script>`, so the test runs it the same way.
const SCRIPT = readFileSync(join(import.meta.dirname, '../../../public/theme.js'), 'utf8');

const root = document.documentElement;

type Listener = () => void;

/** Stands in for the system preferences, which jsdom does not have. */
function stubPreferences(...matching: string[]) {
  const listeners = new Map<string, Listener>();
  const active = new Set(matching);
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return active.has(query);
    },
    addEventListener: (_type: string, listener: Listener) => listeners.set(query, listener),
  }));
  return {
    change(query: string, matches: boolean) {
      if (matches) active.add(query);
      else active.delete(query);
      listeners.get(query)?.();
    },
  };
}

// The page reads these three attributes. They come from G1, which asks for them before first paint.
describe('theme script', () => {
  beforeEach(() => {
    for (const name of root.getAttributeNames()) root.removeAttribute(name);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('chooses light, with no extra contrast or reduced motion, when nothing asks otherwise', () => {
    stubPreferences();

    runInThisContext(SCRIPT);

    expect(root.dataset.theme).toBe('light');
    expect(root.dataset.contrast).not.toBe('more');
    expect(root.dataset.motion).not.toBe('reduce');
  });

  it('reaches each of the four themes from the preferences of the system', () => {
    const dark = '(prefers-color-scheme: dark)';
    const more = '(prefers-contrast: more)';
    const cases = [
      { matching: [], theme: 'light', contrast: false },
      { matching: [dark], theme: 'dark', contrast: false },
      { matching: [more], theme: 'light', contrast: true },
      { matching: [dark, more], theme: 'dark', contrast: true },
    ];

    for (const { matching, theme, contrast } of cases) {
      stubPreferences(...matching);

      runInThisContext(SCRIPT);

      expect(root.dataset.theme).toBe(theme);
      expect(root.dataset.contrast === 'more').toBe(contrast);
    }
  });

  it('respects reduced motion', () => {
    stubPreferences('(prefers-reduced-motion: reduce)');

    runInThisContext(SCRIPT);

    expect(root.dataset.motion).toBe('reduce');
  });

  it('follows a change in the system while the page is open', () => {
    const preferences = stubPreferences();
    runInThisContext(SCRIPT);

    preferences.change('(prefers-color-scheme: dark)', true);

    expect(root.dataset.theme).toBe('dark');
  });
});
