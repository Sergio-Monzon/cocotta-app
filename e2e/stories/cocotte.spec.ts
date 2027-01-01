// The cocotte that celebrates (S10 of M5, BRD-1), in Chromium on the static Storybook build: it moves once,
// for as long as G1 says, and always ends in the pose that the brand drew, which is all that there is with
// reduced motion.
import { expect, test, type Page } from '@playwright/test';

async function open(page: Page, story: string, motion: 'full' | 'reduce') {
  await page.goto(
    `/iframe.html?id=atoms-cocotte--${story}&viewMode=story&globals=motion:${motion}`,
  );
  await expect(page.locator('html')).toHaveAttribute('data-motion', motion);
  await expect(page.locator('#storybook-root svg')).toBeVisible();
}

/** Where each shape is on the page, and whether it is seen. */
const shapes = (page: Page) =>
  page.locator('#storybook-root svg').evaluate((svg) =>
    [...svg.querySelectorAll('path, rect, circle, ellipse')].map((shape) => {
      const { x, y, width, height } = shape.getBoundingClientRect();
      const seen = getComputedStyle(shape.closest('g') ?? shape).opacity;
      return [...[x, y, width, height].map((value) => Math.round(value)), seen];
    }),
  );

/** When each movement ends, in ms, and how many times it is seen. */
const movements = (page: Page) =>
  page.evaluate(() =>
    document.getAnimations().map(({ effect }) => {
      const { endTime, iterations } = effect?.getComputedTiming() ?? {};
      return { ends: Math.round(Number(endTime)), times: iterations };
    }),
  );

for (const { story, ms } of [
  { story: 'celebrating', ms: 900 },
  { story: 'celebrating-briefly', ms: 600 },
]) {
  test(`${story}: moves once, for ${String(ms)} ms, and ends in its pose`, async ({ page }) => {
    // As if time did not pass, so that the start can be measured.
    await page.addInitScript(() => {
      document.addEventListener('animationstart', () => {
        for (const animation of document.getAnimations()) animation.pause();
      });
    });
    await open(page, story, 'reduce');
    expect(await movements(page)).toEqual([]);
    const pose = await shapes(page);

    await open(page, story, 'full');
    await expect.poll(async () => (await movements(page)).length).toBeGreaterThan(0);
    const seen = await movements(page);
    expect(Math.max(...seen.map(({ ends }) => ends))).toBe(ms);
    expect(seen.every(({ times }) => times === 1)).toBe(true);
    await page.evaluate(() => {
      for (const animation of document.getAnimations()) animation.currentTime = 0;
    });
    expect(await shapes(page)).not.toEqual(pose);

    await page.evaluate(() => {
      for (const animation of document.getAnimations()) animation.finish();
    });
    expect(await shapes(page)).toEqual(pose);
  });
}

test('at rest: does not move', async ({ page }) => {
  await open(page, 'at-rest', 'full');

  expect(await movements(page)).toEqual([]);
});
