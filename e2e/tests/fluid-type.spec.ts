import { expect, test, type Page } from '@playwright/test';

// The five fluid roles of G1 § 4 (decision of the PO of 14/11/2026, M1) grow with ACC-1's text size,
// because the limits of their `clamp()` are in `rem`, the root that ACC-1 multiplies (G1 § 4,
// D-ACCSIZE). With ACC-1 at 200 %, they measure exactly double their size at 100 % at phone widths,
// where each role sits on the minimum of its `clamp()` at both sizes.
//
// Not at 768 or 1280 px: there the middle term of the `clamp()` rules, `rem` plus `vw`, and `vw` is a
// share of the width, which the text size does not change. Calculated in T7.1 with the `clamp()` of
// the tokens: from 1.57 to 1.72 times at 768 px, and from 1.43 to 1.74 at 1280 px. The browser's own
// zoom at 200 % in a window of 1280 px, 640 px CSS, also gives 1.43 to 1.74. G1 keeps the maximum of
// each role under 1.6 times its minimum, within the 2.5 that WCAG 1.4.4 allows for fluid text.
const ROLES = ['display', 'h1', 'cook-step', 'cook-quantity', 'cook-timer'] as const;

/** The size in px of each fluid role on the page, as `--cc-typography-<role>-font-size-fluid`. */
function fluidSizes(page: Page): Promise<number[]> {
  return page.evaluate((roles) => {
    return roles.map((role) => {
      const probe = document.createElement('span');
      probe.style.fontSize = `var(--cc-typography-${role}-font-size-fluid)`;
      document.body.append(probe);
      const size = Number.parseFloat(getComputedStyle(probe).fontSize);
      probe.remove();
      return size;
    });
  }, ROLES);
}

/** Sets the text size of ACC-1 the way the settings sheet does, through `public/theme.js`. */
async function setTextScale(page: Page, textScale: 1 | 2): Promise<void> {
  await page.evaluate((scale) => {
    const preferences = (
      window as {
        cocottaAccessibility?: {
          save(choices: Record<string, string | number>): unknown;
        };
      }
    ).cocottaAccessibility;
    preferences?.save({ theme: 'system', contrast: 'system', motion: 'system', textScale: scale });
  }, textScale);
  await expect(page.locator('html')).toHaveCSS('font-size', `${String(16 * textScale)}px`);
}

test.use({ serviceWorkers: 'block' });

for (const width of [320, 390]) {
  test(`doubles the five fluid roles with the text at 200 % at ${String(width)} px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto('/');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

    await setTextScale(page, 1);
    const atOne = await fluidSizes(page);
    await setTextScale(page, 2);
    const atTwo = await fluidSizes(page);

    expect(atOne.every((size) => size > 0)).toBe(true);
    expect(atTwo).toEqual(atOne.map((size) => size * 2));
  });
}
