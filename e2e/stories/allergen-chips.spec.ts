// D-ALLERGENCHIPS, measured in Chromium on the static Storybook build, because jsdom places nothing:
// pressing an allergen tells which ingredients have it, no tag moves for it, and what it tells is in sight
// also with the fourteen of them and the largest text on a small phone. Asked for by the PO and by the
// accessibility review of 19/12/2026.
import { expect, test, type Page } from '@playwright/test';

const SCREENS = [
  { name: 'a phone', width: 375, height: 667, textScale: 1 },
  { name: 'a small phone with the text at 200 %', width: 320, height: 568, textScale: 2 },
  { name: 'a zoom of 400 %', width: 320, height: 256, textScale: 1 },
] as const;

const STORIES = [
  { name: 'four allergens', id: 'molecules-allergenchips--closed', count: 4 },
  {
    name: 'fourteen, with eight ingredients each',
    id: 'molecules-allergenchips--fourteen',
    count: 14,
  },
] as const;

const chips = (page: Page) => page.locator('button[aria-expanded]');

/** Where each tag is, from the first one: the page may go down, and the tags may not move. */
const places = (page: Page) =>
  chips(page).evaluateAll((all) => {
    const first = all[0]?.getBoundingClientRect();
    return all.map((chip) => {
      const { left, top } = chip.getBoundingClientRect();
      return [Math.round(left), Math.round(top - (first?.top ?? 0))];
    });
  });

for (const screen of SCREENS) {
  for (const story of STORIES) {
    test.describe(`${story.name}, on ${screen.name}`, () => {
      test.use({ viewport: { width: screen.width, height: screen.height } });

      test.beforeEach(async ({ page }) => {
        await page.goto(`/iframe.html?id=${story.id}&viewMode=story&globals=theme:light`);
        await expect(chips(page)).toHaveCount(story.count);
        await page.evaluate(async (scale) => {
          document.documentElement.style.fontSize = `${String(scale * 100)}%`;
          // The names change their width when their font arrives, and that is no move of a tag.
          await document.fonts.ready;
        }, screen.textScale);
        const open = page.locator('button[aria-expanded="true"]');
        if ((await open.count()) > 0) await open.click();
        await expect(open).toHaveCount(0);
      });

      test('moves no tag, and tells it in sight without covering the pressed one', async ({
        page,
      }) => {
        const closed = await places(page);
        for (let index = 0; index < story.count; index += 1) {
          for (const block of ['start', 'center', 'end'] as const) {
            const chip = chips(page).nth(index);
            await chip.evaluate((element: HTMLElement, where) => {
              element.scrollIntoView({ block: where });
              element.click();
            }, block);
            await expect(chip).toHaveAttribute('aria-expanded', 'true');
            expect(await places(page)).toEqual(closed);

            const { pressed, told } = await chip.evaluate((element) => {
              const box = (one: Element | null) => {
                const rect = one?.getBoundingClientRect();
                return { top: rect?.top ?? -1, bottom: rect?.bottom ?? -1 };
              };
              return { pressed: box(element), told: box(element.nextElementSibling) };
            });
            expect(told.top).toBeGreaterThanOrEqual(0);
            expect(told.bottom).toBeLessThanOrEqual(screen.height);
            expect(pressed.bottom).toBeLessThanOrEqual(told.top + 0.5);
            await chip.evaluate((element: HTMLElement) => {
              element.click();
            });
          }
        }
      });

      test('never leaves the one with the focus under what it tells', async ({ page }) => {
        // Also when it takes more lines than when it opened, as after turning the phone.
        await page.setViewportSize({ width: 800, height: screen.height });
        await chips(page).first().press('Enter');
        await page.setViewportSize({ width: screen.width, height: screen.height });
        for (let index = 1; index < story.count; index += 1) {
          await page.keyboard.press('Tab');
          await expect(chips(page).nth(index)).toBeFocused();
          const covered = await chips(page)
            .nth(index)
            .evaluate((element) => {
              const told = element.closest('ul')?.querySelector('p')?.getBoundingClientRect();
              return element.getBoundingClientRect().bottom - (told?.top ?? 0);
            });
          expect(covered).toBeLessThanOrEqual(0.5);
        }
      });
    });
  }
}
