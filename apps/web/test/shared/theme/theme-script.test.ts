import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { runInThisContext } from 'node:vm';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type {
  AccessibilityChoices,
  AccessibilityPreferences,
} from '../../../src/shared/preferences/accessibility-preferences';

// The page loads this file as it is, with a plain `<script>`, so the test runs it the same way.
const SCRIPT = readFileSync(join(import.meta.dirname, '../../../public/theme.js'), 'utf8');

/** Where the choices of ACC-1 live on the device (ADR-0010). */
const KEY = 'cocotta.acc1';

const SYSTEM: AccessibilityChoices = {
  theme: 'system',
  contrast: 'system',
  motion: 'system',
  textScale: 1,
};

const DARK = '(prefers-color-scheme: dark)';
const MORE = '(prefers-contrast: more)';
const REDUCE = '(prefers-reduced-motion: reduce)';

// What `index.html` hands the script, filled in from the tokens at build. The surfaces here are not
// G1's, so that a script that wrote its own could not pass.
const LIGHT_SURFACE = '#fafaf0';
const DARK_SURFACE = '#10100a';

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

/**
 * jsdom has no layout, so it cannot compute the font size of the root. This one does what a
 * browser does: the browser's own size, times the percentage that the script writes on `<html>`.
 */
function stubBrowserFontSize(pixels: number) {
  vi.stubGlobal('getComputedStyle', (element: HTMLElement) => {
    const percentage = element.style.fontSize === '' ? 100 : parseFloat(element.style.fontSize);
    return { fontSize: `${String((pixels * percentage) / 100)}px` };
  });
}

/** The `<head>` of `index.html`: the script with what the build fills in, and the theme colors. */
function writeHead(attributes = 'data-compact-from-scale="1.5"') {
  document.head.innerHTML = `
    <meta name="theme-color" content="${LIGHT_SURFACE}" media="(prefers-color-scheme: light)" />
    <meta name="theme-color" content="${DARK_SURFACE}" media="(prefers-color-scheme: dark)" />
    <script src="/theme.js" ${attributes}
      data-surface-light="${LIGHT_SURFACE}" data-surface-dark="${DARK_SURFACE}"></script>`;
}

function store(value: unknown) {
  localStorage.setItem(KEY, typeof value === 'string' ? value : JSON.stringify(value));
}

/** Runs the script as the page does, and hands back what it offers the settings sheet. */
function run(): AccessibilityPreferences {
  runInThisContext(SCRIPT);
  const preferences = window.cocottaAccessibility;
  if (preferences === undefined) throw new Error('The script did not set cocottaAccessibility.');
  return preferences;
}

function themeColors() {
  return [...document.querySelectorAll('meta[name="theme-color"]')].map((meta) =>
    meta.getAttribute('content'),
  );
}

beforeEach(() => {
  for (const name of root.getAttributeNames()) root.removeAttribute(name);
  writeHead();
  localStorage.clear();
  delete window.cocottaAccessibility;
  stubBrowserFontSize(16);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

// The page reads these attributes. They come from G1, which asks for them before first paint, with
// the values of its tokens README: `normal` and `full` too, never an absent attribute.
describe('theme script', () => {
  it('chooses light, normal contrast and full motion when nothing asks otherwise', () => {
    stubPreferences();

    run();

    expect(root.dataset.theme).toBe('light');
    expect(root.dataset.contrast).toBe('normal');
    expect(root.dataset.motion).toBe('full');
    expect(root.hasAttribute('data-text-scale')).toBe(false);
    expect(root.hasAttribute('style')).toBe(false);
  });

  it('reaches each of the four themes from the preferences of the system', () => {
    const cases = [
      { matching: [], theme: 'light', contrast: 'normal' },
      { matching: [DARK], theme: 'dark', contrast: 'normal' },
      { matching: [MORE], theme: 'light', contrast: 'more' },
      { matching: [DARK, MORE], theme: 'dark', contrast: 'more' },
    ];

    for (const { matching, theme, contrast } of cases) {
      stubPreferences(...matching);

      run();

      expect(root.dataset.theme).toBe(theme);
      expect(root.dataset.contrast).toBe(contrast);
    }
  });

  it('respects reduced motion', () => {
    stubPreferences(REDUCE);

    run();

    expect(root.dataset.motion).toBe('reduce');
  });

  it('follows a change in the system while the page is open', () => {
    const preferences = stubPreferences();
    run();

    preferences.change(DARK, true);
    preferences.change(MORE, true);
    preferences.change(REDUCE, true);

    expect(root.dataset.theme).toBe('dark');
    expect(root.dataset.contrast).toBe('more');
    expect(root.dataset.motion).toBe('reduce');
  });
});

// ACC-1: each setting starts at «Sistema», and an explicit choice wins over the system, also to take
// away what the system asks for (D-ACCSYSTEM).
describe('the stored choices', () => {
  it.each([
    { stored: { theme: 'light' }, matching: [DARK], attribute: 'theme', value: 'light' },
    { stored: { theme: 'dark' }, matching: [], attribute: 'theme', value: 'dark' },
    { stored: { contrast: 'normal' }, matching: [MORE], attribute: 'contrast', value: 'normal' },
    { stored: { contrast: 'more' }, matching: [], attribute: 'contrast', value: 'more' },
    { stored: { motion: 'full' }, matching: [REDUCE], attribute: 'motion', value: 'full' },
    { stored: { motion: 'reduce' }, matching: [], attribute: 'motion', value: 'reduce' },
  ])('win over the system: $stored', ({ stored, matching, attribute, value }) => {
    stubPreferences(...matching);
    store({ v: 1, ...SYSTEM, ...stored });

    run();

    expect(root.dataset[attribute]).toBe(value);
  });

  it('reach each of the four themes, against what the system asks for', () => {
    const cases = [
      { theme: 'light', contrast: 'normal', matching: [DARK, MORE] },
      { theme: 'dark', contrast: 'normal', matching: [MORE] },
      { theme: 'light', contrast: 'more', matching: [DARK] },
      { theme: 'dark', contrast: 'more', matching: [] },
    ] as const;

    for (const { theme, contrast, matching } of cases) {
      stubPreferences(...matching);
      store({ v: 1, ...SYSTEM, theme, contrast });

      run();

      expect(root.dataset.theme).toBe(theme);
      expect(root.dataset.contrast).toBe(contrast);
    }
  });

  it('keep an explicit choice when the system changes', () => {
    const preferences = stubPreferences();
    store({ v: 1, theme: 'light', contrast: 'normal', motion: 'full', textScale: 1 });
    run();

    preferences.change(DARK, true);
    preferences.change(MORE, true);
    preferences.change(REDUCE, true);

    expect(root.dataset.theme).toBe('light');
    expect(root.dataset.contrast).toBe('normal');
    expect(root.dataset.motion).toBe('full');
  });

  it('follow the system again once they are back on «Sistema»', () => {
    const preferences = stubPreferences(DARK);
    store({ v: 1, ...SYSTEM, theme: 'light' });
    const accessibility = run();

    accessibility.save(SYSTEM);
    expect(root.dataset.theme).toBe('dark');

    preferences.change(DARK, false);
    expect(root.dataset.theme).toBe('light');
  });
});

// D-ACCSIZE: ACC-1 multiplies the browser's own size, once, on the root (G1 § 4), and G2's compact
// mode starts when that root, divided by 16, reaches `cook.compact-from-scale` (G2 § 12).
describe('the text size', () => {
  it.each([
    { textScale: 1, fontSize: null, compact: false },
    { textScale: 1.25, fontSize: '125%', compact: false },
    { textScale: 1.5, fontSize: '150%', compact: true },
    { textScale: 1.75, fontSize: '175%', compact: true },
    { textScale: 2, fontSize: '200%', compact: true },
  ])('at $textScale sets the root to $fontSize', ({ textScale, fontSize, compact }) => {
    stubPreferences();
    store({ v: 1, ...SYSTEM, textScale });

    run();

    // At 1 nothing is written, so the browser's own size stays exactly as it is.
    expect(root.getAttribute('style')).toBe(fontSize === null ? null : `font-size: ${fontSize};`);
    expect(root.dataset.textScale).toBe(compact ? 'compact' : undefined);
  });

  it('counts the browser’s own size, and never caps it', () => {
    const cases = [
      { browser: 20, textScale: 1, compact: false },
      { browser: 20, textScale: 1.25, compact: true },
      { browser: 24, textScale: 1, compact: true },
    ];
    for (const { browser, textScale, compact } of cases) {
      stubPreferences();
      stubBrowserFontSize(browser);
      store({ v: 1, ...SYSTEM, textScale });

      run();

      expect(root.dataset.textScale).toBe(compact ? 'compact' : undefined);
    }

    // Already at 24 px, 200 % still doubles it: only the steps of ACC-1 stop at 200 %.
    stubBrowserFontSize(24);
    store({ v: 1, ...SYSTEM, textScale: 2 });
    run();
    expect(root.style.fontSize).toBe('200%');
  });

  it('takes the threshold of compact mode from what index.html hands it', () => {
    writeHead('data-compact-from-scale="1.75"');
    stubPreferences();
    const accessibility = run();

    accessibility.save({ ...SYSTEM, textScale: 1.5 });
    expect(root.hasAttribute('data-text-scale')).toBe(false);

    accessibility.save({ ...SYSTEM, textScale: 1.75 });
    expect(root.dataset.textScale).toBe('compact');
  });

  it.each(['', 'data-compact-from-scale="%COMPACT_FROM_SCALE%"', 'data-compact-from-scale="0"'])(
    'never marks compact mode without a threshold: %j',
    (attributes) => {
      writeHead(attributes);
      stubPreferences();
      store({ v: 1, ...SYSTEM, textScale: 2 });

      run();

      expect(root.style.fontSize).toBe('200%');
      expect(root.hasAttribute('data-text-scale')).toBe(false);
    },
  );
});

// D-ACCTHEME: the bar of the browser takes the surface of the theme that shows, chosen or not.
describe('the theme color', () => {
  it('gives every theme-color tag the surface of the theme that shows', () => {
    const cases = [
      { stored: 'system', matching: [], surface: LIGHT_SURFACE },
      { stored: 'system', matching: [DARK], surface: DARK_SURFACE },
      { stored: 'dark', matching: [], surface: DARK_SURFACE },
      { stored: 'light', matching: [DARK], surface: LIGHT_SURFACE },
    ];
    for (const { stored, matching, surface } of cases) {
      writeHead();
      stubPreferences(...matching);
      store({ v: 1, ...SYSTEM, theme: stored });

      run();

      expect(themeColors()).toEqual([surface, surface]);
    }
  });

  it('follows the system while the theme is on «Sistema»', () => {
    const preferences = stubPreferences();
    run();

    preferences.change(DARK, true);

    expect(themeColors()).toEqual([DARK_SURFACE, DARK_SURFACE]);
  });

  it('leaves the theme-color tags alone when it is not handed the surfaces', () => {
    document.head.innerHTML = `
      <meta name="theme-color" content="${LIGHT_SURFACE}" media="(prefers-color-scheme: light)" />
      <meta name="theme-color" content="${DARK_SURFACE}" media="(prefers-color-scheme: dark)" />
      <script src="/theme.js" data-compact-from-scale="1.5"></script>`;
    stubPreferences(DARK);

    run();

    expect(themeColors()).toEqual([LIGHT_SURFACE, DARK_SURFACE]);
  });
});

// A missing or invalid choice reads as its default, and an unknown version as all of them. Nothing
// stored, or a storage that cannot be read, is «Sistema» everywhere, with no error.
describe('a stored value that cannot be used', () => {
  it.each([
    'not json',
    'null',
    '[]',
    '42',
    '"dark"',
    JSON.stringify({ theme: 'dark', contrast: 'more', motion: 'reduce', textScale: 2 }),
    JSON.stringify({ v: 2, theme: 'dark', contrast: 'more', motion: 'reduce', textScale: 2 }),
  ])('reads as «Sistema» everywhere: %s', (stored) => {
    stubPreferences(DARK);
    store(stored);

    const accessibility = run();

    expect(accessibility.read()).toEqual(SYSTEM);
    expect(root.dataset.theme).toBe('dark');
  });

  it('falls back one choice at a time', () => {
    stubPreferences();
    store({ v: 1, theme: 'blue', contrast: 'more', motion: 42, textScale: 3 });
    expect(run().read()).toEqual({ ...SYSTEM, contrast: 'more' });

    store({ v: 1, theme: 'dark', textScale: '1.5' });
    expect(run().read()).toEqual({ ...SYSTEM, theme: 'dark' });
  });

  it('behaves as «Sistema», with no error, when reading the storage throws', () => {
    stubPreferences(DARK, MORE);
    store({ v: 1, theme: 'light', contrast: 'normal', motion: 'full', textScale: 2 });
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('The storage is not available.', 'SecurityError');
    });

    const accessibility = run();

    expect(accessibility.read()).toEqual(SYSTEM);
    expect(root.dataset.theme).toBe('dark');
    expect(root.dataset.contrast).toBe('more');
  });

  it('behaves as «Sistema», with no error, when the page cannot reach the storage', () => {
    stubPreferences(DARK);
    vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('The storage is blocked.', 'SecurityError');
    });

    const accessibility = run();

    expect(accessibility.read()).toEqual(SYSTEM);
    expect(root.dataset.theme).toBe('dark');
  });
});

// The settings sheet of T7.3 reads and saves through the script, so the rule that turns choices into
// attributes lives in one place (ADR-0010).
describe('what the script offers the settings sheet', () => {
  it('reads the stored choices', () => {
    stubPreferences();
    const stored = { theme: 'dark', contrast: 'more', motion: 'reduce', textScale: 1.75 } as const;
    store({ v: 1, ...stored });

    expect(run().read()).toEqual(stored);
  });

  it('keeps the choices as version 1 and applies them at once', () => {
    stubPreferences();
    const accessibility = run();
    const chosen = { theme: 'dark', contrast: 'more', motion: 'reduce', textScale: 1.5 } as const;

    expect(accessibility.save(chosen)).toEqual(chosen);

    expect(JSON.parse(localStorage.getItem(KEY) ?? 'null')).toEqual({ v: 1, ...chosen });
    expect(accessibility.read()).toEqual(chosen);
    expect(root.dataset.theme).toBe('dark');
    expect(root.dataset.contrast).toBe('more');
    expect(root.dataset.motion).toBe('reduce');
    expect(root.style.fontSize).toBe('150%');
    expect(root.dataset.textScale).toBe('compact');
    expect(themeColors()).toEqual([DARK_SURFACE, DARK_SURFACE]);
  });

  it('takes the root back to the browser’s own size at 1', () => {
    stubPreferences();
    store({ v: 1, ...SYSTEM, textScale: 2 });
    const accessibility = run();

    accessibility.save(SYSTEM);

    expect(root.hasAttribute('style')).toBe(false);
    expect(root.hasAttribute('data-text-scale')).toBe(false);
  });

  it('keeps an invalid choice as its default', () => {
    stubPreferences();
    const accessibility = run();

    const kept = accessibility.save({ ...SYSTEM, theme: 'blue', textScale: 3 } as never);

    expect(kept).toEqual(SYSTEM);
    expect(JSON.parse(localStorage.getItem(KEY) ?? 'null')).toEqual({ v: 1, ...SYSTEM });
  });

  it('still applies, to this page, the choices that the device cannot keep', () => {
    stubPreferences();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('The storage is full.', 'QuotaExceededError');
    });
    const accessibility = run();

    const kept = accessibility.save({ ...SYSTEM, theme: 'dark' });

    expect(kept).toEqual({ ...SYSTEM, theme: 'dark' });
    expect(accessibility.read()).toEqual({ ...SYSTEM, theme: 'dark' });
    expect(root.dataset.theme).toBe('dark');
  });

  it('hands out a copy, so the sheet cannot change the choices without saving them', () => {
    stubPreferences();
    const accessibility = run();

    const read = accessibility.read() as { theme: string };
    read.theme = 'dark';

    expect(accessibility.read()).toEqual(SYSTEM);
    expect(root.dataset.theme).toBe('light');
  });
});
