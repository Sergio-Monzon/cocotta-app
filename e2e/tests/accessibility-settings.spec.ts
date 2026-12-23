import { expect, test, type Locator, type Page } from '@playwright/test';

// The accessibility settings of ACC-1 on the page (G2 § 14): the header button «Accesibilidad»
// opens the sheet, and each choice goes through `public/theme.js`, which keeps it on the device and
// applies it at once (ADR-0010), but for a theme or a contrast within the interval (D-ACCFLASH).

/** Where the choices live on the device. */
const KEY = 'cocotta.acc1';

// No service worker: these tests are about what each load does, which a worker that answers with
// an earlier page must not get in the way of. The worker has its own tests.
test.use({ serviceWorkers: 'block' });

/** The attributes that the script sets on the root, and what the device keeps. */
function stateOf(page: Page) {
  return page.evaluate((key) => {
    const root = document.documentElement;
    return {
      theme: root.dataset.theme,
      contrast: root.dataset.contrast,
      motion: root.dataset.motion,
      fontSize: root.style.fontSize,
      textScale: root.dataset.textScale ?? null,
      stored: JSON.parse(localStorage.getItem(key) ?? 'null') as unknown,
    };
  }, KEY);
}

/** Opens the sheet with the header button, as a person does. */
async function openSettings(page: Page): Promise<Locator> {
  await page.getByRole('button', { name: 'Accesibilidad' }).click();
  const sheet = page.getByRole('dialog', { name: 'Accesibilidad' });
  await expect(sheet).toBeVisible();
  return sheet;
}

function optionOf(sheet: Locator, group: string, name: string): Locator {
  return sheet.getByRole('group', { name: group }).getByRole('radio', { name });
}

/**
 * `motion.limit.luminance-interval-min`, as the page has it, in ms (D-ACCFLASH). The built CSS is
 * minified, so `800ms` arrives as `.8s`.
 */
async function luminanceInterval(page: Page): Promise<number> {
  const value = await page.evaluate(() =>
    getComputedStyle(document.documentElement)
      .getPropertyValue('--cc-motion-limit-luminance-interval-min')
      .trim(),
  );
  const match = /^(\d*\.?\d+)(ms|s)$/.exec(value);
  if (match === null) throw new Error(`The page has no luminance interval: «${value}»`);
  return Number(match[1]) * (match[2] === 's' ? 1000 : 1);
}

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light', contrast: 'no-preference', reducedMotion: null });
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
});

// D-ACCENTRY and D-SHEETFOCUS: the button at the top right of the page, after «Cocotta»; the sheet
// opens with the focus on its title, named and described by its note.
test('opens the sheet from the header button at the top right, with the focus on its title', async ({
  page,
}) => {
  const title = await page.getByRole('link', { name: 'Cocotta' }).boundingBox();
  const button = await page.getByRole('button', { name: 'Accesibilidad' }).boundingBox();
  if (title === null || button === null) throw new Error('The header is not drawn');
  expect(button.x).toBeGreaterThan(title.x + title.width);
  expect(button.y).toBeLessThan(title.y + title.height);

  const sheet = await openSettings(page);

  await expect(sheet.getByRole('heading', { name: 'Accesibilidad' })).toBeFocused();
  await expect(sheet).toHaveAccessibleDescription(
    'Los cambios se aplican al momento y se guardan solo en este dispositivo. «Sistema» usa lo que ya tienes elegido en él.',
  );
  await expect(sheet.getByRole('group')).toHaveCount(4);
});

// Each choice is kept and applied at once, with no «Guardar», and the next load starts with it.
const CHANGES = [
  {
    group: 'Tamaño del texto',
    option: '200 %',
    applied: { fontSize: '200%', textScale: 'compact' },
    stored: { textScale: 2 },
  },
  {
    group: 'Contraste',
    option: 'Más contraste',
    applied: { contrast: 'more' },
    stored: { contrast: 'more' },
  },
  {
    group: 'Movimiento',
    option: 'Reducido',
    applied: { motion: 'reduce' },
    stored: { motion: 'reduce' },
  },
  { group: 'Tema', option: 'Oscuro', applied: { theme: 'dark' }, stored: { theme: 'dark' } },
] as const;

for (const { group, option, applied, stored } of CHANGES) {
  test(`applies and keeps «${option}» of «${group}» at once, and after a reload`, async ({
    page,
  }) => {
    const sheet = await openSettings(page);

    await optionOf(sheet, group, option).click();

    // Read right after the click, with no waiting: it applies at once.
    expect(await stateOf(page)).toMatchObject({
      ...applied,
      stored: {
        v: 1,
        theme: 'system',
        contrast: 'system',
        motion: 'system',
        textScale: 1,
        ...stored,
      },
    });

    await page.reload();
    expect(await stateOf(page)).toMatchObject(applied);
    await expect(optionOf(await openSettings(page), group, option)).toBeChecked();
  });
}

// D-ACCFLASH: an arrow held down in the theme group goes round it again and again, but the theme
// changes at most once every `motion.limit.luminance-interval-min`: the first change at once, the
// last one chosen when the interval ends.
//
// The page runs on Playwright's clock, stopped while the keys are pressed and then moved by hand,
// so the interval is the one of the page's own timer. Timing the changes on real time measured when
// the browser reported each one, which a loaded CI runner delays: once 795 ms for an 800 ms wait.
test('changes the theme at most once per interval while an arrow key is held down', async ({
  page,
}) => {
  await page.clock.install();
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.reload();
  const interval = await luminanceInterval(page);
  const sheet = await openSettings(page);
  await page.evaluate(() => {
    const root = document.documentElement;
    const changes: (string | undefined)[] = [];
    let last = root.dataset.theme;
    new MutationObserver(() => {
      if (root.dataset.theme === last) return;
      last = root.dataset.theme;
      changes.push(last);
    }).observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    (window as { themeChanges?: typeof changes }).themeChanges = changes;
  });
  const changes = () =>
    page.evaluate(() => (window as { themeChanges?: (string | undefined)[] }).themeChanges ?? []);

  await optionOf(sheet, 'Tema', 'Sistema').focus();
  // From here on, the page's time only moves when the test moves it.
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  // Six presses in a row, as a held key repeats: Claro, Oscuro, Sistema, Claro, Oscuro, Sistema.
  for (let press = 0; press < 6; press += 1) await page.keyboard.press('ArrowDown');
  await expect(optionOf(sheet, 'Tema', 'Sistema')).toBeChecked();

  // The first change at once; the rest wait for the whole interval, and not a millisecond less.
  expect(await changes()).toEqual(['light']);
  await page.clock.runFor(interval - 1);
  expect(await changes()).toEqual(['light']);
  // «Sistema», with a system in dark, when the interval ends.
  await page.clock.runFor(1);
  expect(await changes()).toEqual(['light', 'dark']);

  // Nothing is left waiting, and the device keeps the last choice.
  await page.clock.runFor(interval * 2);
  expect(await changes()).toEqual(['light', 'dark']);
  expect(await stateOf(page)).toMatchObject({ theme: 'dark', stored: { theme: 'system' } });
});

// D-SHEETFOCUS and D-ACCENTRY: the focus goes back to the button, with the keyboard and with a press.
test('gives the focus back to the button when the sheet closes', async ({ page }) => {
  const button = page.getByRole('button', { name: 'Accesibilidad' });
  const sheet = page.getByRole('dialog', { name: 'Accesibilidad' });

  await button.focus();
  await page.keyboard.press('Enter');
  await expect(sheet.getByRole('heading', { name: 'Accesibilidad' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  await expect(button).toBeFocused();

  await openSettings(page);
  await sheet.getByRole('button', { name: 'Cerrar' }).click();
  await expect(sheet).toBeHidden();
  await expect(button).toBeFocused();
});
