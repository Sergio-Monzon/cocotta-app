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
const bar = (page: Page) => page.locator('[data-reading]');
const cocotte = (page: Page) => page.locator('#storybook-root svg[viewBox="0 0 200 200"]');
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

      test('says how much of the step is left, only when it does not fit', async ({ page }) => {
        await open(page, 'last-step', 1);
        await expect(bar(page)).toBeHidden();

        await open(page, 'long-recipe', textScale);
        await expect(bar(page)).toBeVisible();
        const from = await box(bar(page));
        await page.evaluate(() => {
          window.scrollTo(0, document.documentElement.scrollHeight);
        });
        await expect.poll(async () => (await box(bar(page))).y).toBeGreaterThan(from.y);
        const to = await box(bar(page));
        expect(to.y + to.height).toBeLessThan((await box(forward(page))).y);
      });
    });
  }
}

for (const screen of SCREENS) {
  for (const textScale of [1, 2]) {
    test.describe(`at the end, on ${screen.name}, with the text at ${String(textScale * 100)} %`, () => {
      test.use({ viewport: { width: screen.width, height: screen.height } });

      test('has the title and its button together in the middle', async ({ page }) => {
        await open(page, 'end', textScale);
        const leave = page.getByRole('button', { name: 'Volver a la receta' });
        await expect.poll(async () => (await box(leave)).height).toBe(60);
        const [heading, button, previous] = await Promise.all([
          box(title(page)),
          box(leave),
          box(page.getByRole('button', { name: 'Atrás, al último paso' })),
        ]);
        const middle = screen.width / 2;
        expect(Math.abs(heading.x + heading.width / 2 - middle)).toBeLessThanOrEqual(1);
        expect(Math.abs(button.x + button.width / 2 - middle)).toBeLessThanOrEqual(1);
        expect(button.width).toBeGreaterThanOrEqual(250);
        // Each measure is rounded.
        const gap = button.y - (heading.y + heading.height);
        const low = screen.height <= 376;
        expect(Math.abs(gap - (textScale === 1 && !low ? 20 : 16))).toBeLessThanOrEqual(1);

        // The cocotte, over the title, only while everything else fits (S10 of M5).
        if (textScale === 1) {
          const pot = await box(cocotte(page));
          expect(pot).toMatchObject({ width: low ? 80 : 120, height: low ? 80 : 120 });
          expect(Math.abs(pot.x + pot.width / 2 - middle)).toBeLessThanOrEqual(1);
          expect(pot.y).toBeGreaterThanOrEqual(0);
          expect(pot.y + pot.height).toBeLessThanOrEqual(heading.y);
        } else await expect(cocotte(page)).toBeHidden();
        const hidden = await page.evaluate(
          () => document.documentElement.scrollHeight - window.innerHeight,
        );
        expect(hidden).toBeLessThanOrEqual(0);
        expect(await overflow(page)).toBeLessThanOrEqual(0);

        // «Atrás» is where the steps have it, and a second tap on «Terminar» finds nothing.
        expect(previous).toMatchObject({ x: 16, y: screen.height - 72, height: 60 });
        const under = await page.evaluate(
          ([x, y]) => document.elementFromPoint(x, y)?.closest('button') ?? null,
          [screen.width - 122, screen.height - 42] as const,
        );
        expect(under).toBeNull();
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
    await expect(bar(page)).toBeHidden();
    expect(await overflow(page)).toBeLessThanOrEqual(0);
  });
});

test.describe('on a phone standing up', () => {
  test.use({ viewport: { width: 375, height: 667 } });

  test('has no bar, and «Siguiente» fills its row', async ({ page }) => {
    await open(page, 'long-recipe', 1);
    await expect(bar(page)).toBeHidden();
    expect((await box(forward(page))).width).toBeGreaterThan(212);
  });
});

// S10 of M5: at the end, 150 px standing up (u2), and none where it would take the place of what matters.
for (const { name, width, height, textScale, size } of [
  { name: 'a phone standing up', width: 375, height: 667, textScale: 1, size: 150 },
  { name: 'the smallest phone standing up', width: 320, height: 568, textScale: 1, size: 150 },
  { name: 'a phone with the text at 200 %', width: 375, height: 667, textScale: 2, size: 0 },
  { name: 'a window at 400 %', width: 320, height: 256, textScale: 1, size: 0 },
  { name: 'a very low phone lying down', width: 568, height: 300, textScale: 1, size: 0 },
]) {
  test.describe(`the cocotte at the end, on ${name}`, () => {
    test.use({ viewport: { width, height } });

    test(size > 0 ? `measures ${String(size)} px` : 'is not there', async ({ page }) => {
      await open(page, 'end', textScale);
      if (size > 0) {
        await expect
          .poll(() => box(cocotte(page)))
          .toMatchObject({ x: Math.round((width - size) / 2), width: size, height: size });
        await expect(page.getByRole('button', { name: 'Volver a la receta' })).toBeInViewport({
          ratio: 1,
        });
      } else await expect(cocotte(page)).toBeHidden();
    });
  });
}
