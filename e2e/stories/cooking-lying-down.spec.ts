// «Cocinar ahora» on a phone lying down, measured in Chromium on the static Storybook build, because jsdom
// places nothing (L16 of M5, approved by the PO on 31/12/2026): what moves the recipe forward is always in
// sight and in the same place, with at least two lines of the step over it, also with the largest text.
import { expect, test, type Locator, type Page } from '@playwright/test';

const SCREENS = [
  { name: 'a phone', width: 844, height: 390 },
  { name: 'a small phone', width: 667, height: 375 },
  { name: 'the smallest phone', width: 568, height: 320 },
  { name: 'a laptop with zoom', width: 683, height: 340 },
] as const;

/** Storybook has titles of its own, out of sight. */
const title = (page: Page) => page.locator('#storybook-root h1');

async function open(page: Page, story: string, textScale: number) {
  await page.goto(`/iframe.html?id=features-cooking--${story}&viewMode=story&globals=theme:light`);
  await expect(title(page)).toBeVisible();
  await page.evaluate(async (scale) => {
    const root = document.documentElement;
    root.style.fontSize = `${String(scale * 100)}%`;
    // As `theme.js` does from 150 % (G2 § 12).
    if (scale >= 1.5) root.dataset.textScale = 'compact';
    await document.fonts.ready;
  }, textScale);
}

const box = async (locator: Locator) => {
  const { x, y, width, height } = (await locator.boundingBox()) ?? {
    x: 0,
    y: 0,
    width: 0,
    height: 0,
  };
  return {
    x: Math.round(x),
    y: Math.round(y),
    width: Math.round(width),
    height: Math.round(height),
  };
};
const forward = (page: Page) => page.getByRole('button', { name: /^(Siguiente|Terminar)$/u });
const back = (page: Page) => page.getByRole('button', { name: 'Atrás' });
const text = (page: Page) => page.locator('#storybook-root p').first();
const overflow = (page: Page) =>
  page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

for (const screen of SCREENS) {
  for (const textScale of [1, 2]) {
    test.describe(`on ${screen.name}, with the text at ${String(textScale * 100)} %`, () => {
      test.use({ viewport: { width: screen.width, height: screen.height } });

      test('keeps «Siguiente» in one place, from the first step to the last', async ({ page }) => {
        const place = { x: screen.width - 228, y: screen.height - 72, width: 212, height: 60 };
        for (const story of ['first-step', 'step', 'long-recipe', 'last-step']) {
          await open(page, story, textScale);
          await expect.poll(() => box(forward(page)), story).toEqual(place);
          expect(await overflow(page), story).toBeLessThanOrEqual(0);
        }
        await open(page, 'step', textScale);
        expect(await box(back(page))).toMatchObject({ x: 16, y: place.y, height: 60 });
      });

      test('leaves two lines of the step in sight, under a header of one row', async ({ page }) => {
        await open(page, 'long-recipe', textScale);
        const line = await text(page).evaluate((step) =>
          parseFloat(getComputedStyle(step).lineHeight),
        );
        const step = await box(text(page));
        expect((await box(forward(page))).y - 8 - step.y).toBeGreaterThanOrEqual(2 * line);

        const [leave, heading, letters] = await Promise.all([
          box(page.getByRole('button', { name: 'Salir' })),
          box(title(page)),
          box(page.getByRole('button', { name: 'Accesibilidad' })),
        ]);
        expect(leave.x + leave.width).toBeLessThanOrEqual(heading.x);
        expect(heading.x + heading.width).toBeLessThan(letters.x);
        expect(step.y).toBeLessThanOrEqual(textScale === 1 ? 56 : 68);
      });
    });
  }
}

// WCAG 1.4.10: a window at 400 % is no phone lying down, and nothing is fixed in it.
test.describe('on a window at 400 %', () => {
  test.use({ viewport: { width: 320, height: 256 } });

  test('goes down with the page', async ({ page }) => {
    await open(page, 'long-recipe', 1);
    await expect(forward(page)).not.toBeInViewport();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
});

test.describe('on a phone standing up', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('has «Siguiente» as wide as its row', async ({ page }) => {
    await open(page, 'long-recipe', 1);
    expect((await box(forward(page))).width).toBeGreaterThan(212);
  });
});
