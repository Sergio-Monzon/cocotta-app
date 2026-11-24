import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { expect, test, type Page } from '@playwright/test';

// ACC-1 on the device (ADR-0010): `public/theme.js` reads the choices kept in `localStorage` before
// the first paint, and each one on «Sistema» follows the system. These tests store the choices
// before any script of the page runs, as for a person who chose them on an earlier visit.

/** Where the choices live, in the format of version 1. */
const KEY = 'cocotta.acc1';

interface Choices {
  theme: 'system' | 'light' | 'dark';
  contrast: 'system' | 'normal' | 'more';
  motion: 'system' | 'full' | 'reduce';
  textScale: 1 | 1.25 | 1.5 | 1.75 | 2;
}

const SYSTEM: Choices = { theme: 'system', contrast: 'system', motion: 'system', textScale: 1 };

/** `cook.compact-from-scale`, read from the tokens that the web is built with. */
const COMPACT_FROM_SCALE = (() => {
  const path = join(import.meta.dirname, '../../packages/tokens/tokens/component/product.json');
  const tokens = JSON.parse(readFileSync(path, 'utf8')) as {
    cook: { 'compact-from-scale': { $value: number } };
  };
  return tokens.cook['compact-from-scale'].$value;
})();

// The four themes of G1, each against a system that asks for the opposite, so that only the stored
// choice can reach it.
const THEMES = [
  { name: 'light', theme: 'light', contrast: 'normal', against: ['dark', 'more'] },
  { name: 'dark', theme: 'dark', contrast: 'normal', against: ['light', 'more'] },
  { name: 'light 7:1', theme: 'light', contrast: 'more', against: ['dark', 'no-preference'] },
  { name: 'dark 7:1', theme: 'dark', contrast: 'more', against: ['light', 'no-preference'] },
] as const;

async function storeChoices(page: Page, choices: Partial<Choices>) {
  await page.addInitScript(
    ([key, value]) => {
      window.localStorage.setItem(key, value);
    },
    [KEY, JSON.stringify({ v: 1, ...SYSTEM, ...choices })] as const,
  );
}

/** What the settings sheet of T7.3 calls to change the choices. */
async function saveChoices(page: Page, choices: Choices) {
  await page.evaluate((chosen) => {
    const preferences = (window as { cocottaAccessibility?: { save(value: Choices): unknown } })
      .cocottaAccessibility;
    preferences?.save(chosen);
  }, choices);
}

/** The surface that the page hands the script for a theme, filled in at build from the tokens. */
function surfaceOf(page: Page, theme: 'light' | 'dark') {
  return page.locator('script[src="/theme.js"]').getAttribute(`data-surface-${theme}`);
}

function themeColors(page: Page) {
  return page
    .locator('meta[name="theme-color"]')
    .evaluateAll((tags) => tags.map((tag) => tag.getAttribute('content')));
}

// No service worker: what is checked is what the script does with each load, which a worker that
// answers with an earlier page must not get in the way of. The worker has its own tests.
test.use({ serviceWorkers: 'block' });

test('the built page hands the script the threshold and the surfaces of the tokens', async ({
  request,
}) => {
  const html = await (await request.get('/')).text();
  const script = /<script\b[^>]*\bsrc="\/theme\.js"[^>]*>/.exec(html)?.[0] ?? '(no script)';

  expect(/data-compact-from-scale="([^"]*)"/.exec(script)?.[1]).toBe(String(COMPACT_FROM_SCALE));
  expect(script).toMatch(/data-surface-light="#[0-9A-Fa-f]{6}"/);
  expect(script).toMatch(/data-surface-dark="#[0-9A-Fa-f]{6}"/);
});

for (const { name, theme, contrast, against } of THEMES) {
  test.describe(`${name} theme`, () => {
    test('is reached through the stored choices, against the system', async ({ page }) => {
      await page.emulateMedia({ colorScheme: against[0], contrast: against[1] });
      await storeChoices(page, { theme, contrast });

      await page.goto('/');

      const root = page.locator('html');
      await expect(root).toHaveAttribute('data-theme', theme);
      await expect(root).toHaveAttribute('data-contrast', contrast);
      // The bar of the browser follows the theme that shows, not the system (D-ACCTHEME).
      const surface = await surfaceOf(page, theme);
      expect(await themeColors(page)).toEqual([surface, surface]);
    });

    test('is reached through the system, with the choices on «Sistema»', async ({ page }) => {
      await page.emulateMedia({
        colorScheme: theme,
        contrast: contrast === 'more' ? 'more' : 'no-preference',
      });
      await storeChoices(page, SYSTEM);

      await page.goto('/');

      const root = page.locator('html');
      await expect(root).toHaveAttribute('data-theme', theme);
      await expect(root).toHaveAttribute('data-contrast', contrast);
      const surface = await surfaceOf(page, theme);
      expect(await themeColors(page)).toEqual([surface, surface]);
    });
  });
}

test('the four stored themes paint four different canvases', async ({ browser }) => {
  const canvases = new Set<string>();
  for (const { theme, contrast } of THEMES) {
    const context = await browser.newContext({ serviceWorkers: 'block' });
    const page = await context.newPage();
    // The same system every time, so that only the stored choices can paint four canvases.
    await page.emulateMedia({ colorScheme: 'light', contrast: 'no-preference' });
    await storeChoices(page, { theme, contrast });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    canvases.add(await page.evaluate(() => getComputedStyle(document.body).backgroundColor));
    await context.close();
  }

  expect(canvases.size).toBe(4);
});

test('keeps a stored theme when the system changes, and follows the system on «Sistema»', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
  await storeChoices(page, { theme: 'light', motion: 'full' });
  await page.goto('/');
  const root = page.locator('html');

  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(root).toHaveAttribute('data-motion', 'full');

  // Back on «Sistema», the way the settings sheet goes back.
  await saveChoices(page, SYSTEM);
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveAttribute('data-motion', 'reduce');

  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
  await expect(root).toHaveAttribute('data-theme', 'light');
  await expect(root).toHaveAttribute('data-motion', 'full');
});

for (const textScale of [1, 1.25, 1.5, 1.75, 2] as const) {
  test(`multiplies the browser’s own size by ${String(textScale)}`, async ({ page }) => {
    await storeChoices(page, { textScale });

    await page.goto('/');

    const root = page.locator('html');
    // Chromium's own size is 16 px. At 1, the script writes nothing on the root.
    const fontSize = await root.evaluate((html) => getComputedStyle(html).fontSize);
    expect(fontSize).toBe(`${String(16 * textScale)}px`);
    if (textScale === 1) await expect(root).not.toHaveAttribute('style');
    // G2's compact mode starts at `cook.compact-from-scale`; outside it, there is no attribute.
    if (textScale >= COMPACT_FROM_SCALE) {
      await expect(root).toHaveAttribute('data-text-scale', 'compact');
    } else {
      await expect(root).not.toHaveAttribute('data-text-scale');
    }
  });
}

test('behaves as «Sistema», with no error, when the storage cannot be read', async ({ page }) => {
  const errors: Error[] = [];
  page.on('pageerror', (error) => errors.push(error));
  await page.emulateMedia({ colorScheme: 'dark', contrast: 'more' });
  await storeChoices(page, { theme: 'light', contrast: 'normal' });
  await page.addInitScript(() => {
    Storage.prototype.getItem = () => {
      throw new DOMException('The storage is blocked.', 'SecurityError');
    };
  });

  await page.goto('/');

  const root = page.locator('html');
  await expect(root).toHaveAttribute('data-theme', 'dark');
  await expect(root).toHaveAttribute('data-contrast', 'more');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  expect(errors).toEqual([]);
});

// Backlog T0-34: the attributes are on `<html>` before the first paint, and the theme does not
// change while the page loads. An observer that starts before any script of the page records every
// change of the attributes, and the browser's own paint timing says when it first painted.
test('sets every attribute before the first paint, and never changes it while loading', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light', contrast: 'no-preference' });
  await storeChoices(page, { theme: 'dark', contrast: 'more', motion: 'reduce', textScale: 2 });
  await page.addInitScript(() => {
    const changes: { name: string; oldValue: string | null; at: number }[] = [];
    new MutationObserver((records) => {
      const at = performance.now();
      for (const record of records) {
        if (record.target !== document.documentElement || record.attributeName === null) continue;
        changes.push({ name: record.attributeName, oldValue: record.oldValue, at });
      }
    }).observe(document, {
      subtree: true,
      attributes: true,
      attributeOldValue: true,
      attributeFilter: ['data-theme', 'data-contrast', 'data-motion', 'data-text-scale', 'style'],
    });
    (window as { themeChanges?: typeof changes }).themeChanges = changes;
  });

  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => performance.getEntriesByType('paint').length))
    .toBeGreaterThan(0);

  const { changes, firstPaint, final } = await page.evaluate(() => {
    const root = document.documentElement;
    return {
      changes: (
        window as { themeChanges?: { name: string; oldValue: string | null; at: number }[] }
      ).themeChanges,
      firstPaint: Math.min(
        ...performance.getEntriesByType('paint').map((entry) => entry.startTime),
      ),
      final: {
        theme: root.dataset.theme,
        contrast: root.dataset.contrast,
        motion: root.dataset.motion,
        textScale: root.dataset.textScale,
        fontSize: root.style.fontSize,
      },
    };
  });

  expect(final).toEqual({
    theme: 'dark',
    contrast: 'more',
    motion: 'reduce',
    textScale: 'compact',
    fontSize: '200%',
  });
  // Each attribute is set once, from nothing to its final value, and before anything is painted.
  for (const name of ['data-theme', 'data-contrast', 'data-motion', 'data-text-scale', 'style']) {
    const ofThis = (changes ?? []).filter((change) => change.name === name);
    expect(ofThis, name).toHaveLength(1);
    expect(ofThis[0]?.oldValue, name).toBeNull();
    expect(ofThis[0]?.at, name).toBeLessThan(firstPaint);
  }
});
