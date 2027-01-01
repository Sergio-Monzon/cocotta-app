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

      // L21 of M5, approved by the PO on 1/1/2027.
      test('moves nothing when it says something, and everything fits', async ({ page }) => {
        const mark = page.getByRole('button', { name: 'Marcar como cocinada' });
        const leave = page.getByRole('button', { name: 'Volver a la receta' });
        const notice = page.getByText(/^(Info|Error):/u).locator('..');
        const window = page.getByRole('alertdialog');
        /** Where everything is, and where it was in the first state. */
        const states = async (stories: string[], places: () => Promise<unknown>) => {
          let first: unknown;
          for (const story of stories) {
            await open(page, story, textScale);
            await expect.poll(async () => (await box(leave)).height, story).toBe(60);
            first ??= await places();
            expect(await places(), story).toEqual(first);
            const hidden = await page.evaluate(() => {
              const { scrollHeight, scrollWidth, clientHeight, clientWidth } =
                document.documentElement;
              return [scrollWidth - clientWidth, scrollHeight - clientHeight];
            });
            expect(hidden, story).toEqual([0, 0]);
            // An error has no place on the page with large text.
            await expect(window).toBeVisible({ visible: textScale > 1 && /off|not/u.test(story) });
            if (await window.isVisible()) {
              const { y, height } = await box(window);
              expect(y).toBeGreaterThan(0);
              expect(y + height).toBe(screen.height);
            } else if (await notice.isVisible()) {
              expect((await box(notice)).y).toBeGreaterThanOrEqual((await box(title(page))).y);
            }
          }
        };
        const previous = page.locator('button', { hasText: 'Atrás' });
        await states(['end', 'end-undone', 'end-offline'], () =>
          Promise.all([title(page), cocotte(page), mark, leave, previous].map(box)),
        );
        // In the middle, and «Volver a la receta» goes to the row of «Atrás» only if it does not fit.
        await open(page, 'end', textScale);
        const [one, other, arrow] = await Promise.all([box(mark), box(leave), box(previous)]);
        const row = textScale === 1 || screen.width >= 736;
        expect(other.y).toBe(row ? one.y : arrow.y);
        const from = one.x;
        const to = row ? other.x + other.width : one.x + one.width;
        expect(Math.abs((from + to) / 2 - screen.width / 2)).toBeLessThanOrEqual(1);
        expect(arrow).toMatchObject({ x: 16, y: screen.height - 72, height: 60 });

        await states(['celebrated', 'not-withdrawn'], () =>
          Promise.all([title(page), cocotte(page), leave].map(box)),
        );
      });
    });
  }
}

test.describe('at the end, on a phone standing up with the text at 200 %', () => {
  test.use({ viewport: { width: 360, height: 740 } });

  test('has «Atrás» and «Volver a la receta» in one row, as tall as each other', async ({
    page,
  }) => {
    await open(page, 'end', 2);
    const arrow = page.getByRole('button', { name: 'Atrás, al último paso' });
    await expect.poll(() => box(arrow)).toEqual({ x: 16, y: 626, width: 60, height: 98 });
    expect(await box(page.getByRole('button', { name: 'Volver a la receta' }))).toEqual({
      x: 88,
      y: 626,
      width: 256,
      height: 98,
    });
  });
});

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
