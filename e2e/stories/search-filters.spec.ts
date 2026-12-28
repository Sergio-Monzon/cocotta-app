// The sheet of the filters (b3 and b8 of M4), measured in Chromium on the static Storybook build, because
// jsdom places nothing: «Ver recetas» stays at the foot of the sheet with nothing showing under it, and
// never covers what has the focus (WCAG 2.4.11). With large text it goes with the rest.
import { expect, test } from '@playwright/test';

const SCREENS = [
  { name: 'a phone', width: 360, height: 740, textScale: 1, pinned: true },
  { name: 'a small phone with the text at 200 %', width: 320, height: 568, textScale: 2 },
  { name: 'a phone on its side', width: 640, height: 360, textScale: 1 },
] as const;

for (const screen of SCREENS) {
  test(`the filters, on ${screen.name}`, async ({ page }) => {
    await page.setViewportSize({ width: screen.width, height: screen.height });
    await page.goto('/iframe.html?id=features-search--filters&viewMode=story&globals=theme:light');
    const send = page.getByRole('button', { name: 'Ver recetas' });
    await expect(send).toBeVisible();
    await page.evaluate(async (scale) => {
      const root = document.documentElement;
      root.style.fontSize = `${String(scale * 100)}%`;
      if (scale > 1) root.dataset.textScale = 'compact';
      await document.fonts.ready;
    }, screen.textScale);

    const foot = () =>
      send.evaluate((button) => {
        const box = button.parentElement as HTMLElement;
        const panel = box.parentElement as HTMLElement;
        const under = panel.getBoundingClientRect().bottom - panel.clientTop;
        return {
          pinned: getComputedStyle(box).position === 'sticky',
          gap: Math.abs(under - box.getBoundingClientRect().bottom),
        };
      });
    if ('pinned' in screen) expect((await foot()).gap).toBeLessThan(1);
    expect((await foot()).pinned).toBe('pinned' in screen);

    // The time, three levels, fourteen allergens and «Desmarcar todo», after «Cerrar».
    for (let stop = 0; stop < 20; stop += 1) {
      await page.keyboard.press('Tab');
      const covered = await send.evaluate((button) => {
        const focused = document.activeElement as HTMLElement;
        const box = button.parentElement as HTMLElement;
        if (box.contains(focused) || getComputedStyle(box).position !== 'sticky') return 0;
        return focused.getBoundingClientRect().bottom - box.getBoundingClientRect().top;
      });
      expect(covered).toBeLessThanOrEqual(0.5);
    }
    await page.keyboard.press('Tab');
    await expect(send).toBeFocused();
    await expect(send).toBeInViewport({ ratio: 1 });
  });
}
