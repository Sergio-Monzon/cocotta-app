// What jsdom cannot see, measured in Chromium on the static Storybook build, in the four themes:
// the colors on hover and when pressed, the stroke of the icons, the underline of links, the link
// that leaves the app and the borders and the height of the text field. Each value is compared with
// the token that it comes from, read in the same theme, so a token can change without touching this
// test, but a rule that stops reading its token fails. From the review of M1 tramo 6, where these
// were only measured by hand.
import { expect, test, type Locator, type Page } from '@playwright/test';

import { THEMES, type Theme } from './themes';

/** Opens a story alone, in a theme, and waits until it has rendered in that theme. */
async function openStory(page: Page, id: string, theme: Theme): Promise<void> {
  await page.goto(`/iframe.html?id=${id}&viewMode=story&globals=theme:${theme.global}`);
  await expect(page.locator('#storybook-root > *').first()).toBeAttached();
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme.theme);
  await expect(page.locator('html')).toHaveAttribute('data-contrast', theme.contrast);
}

/**
 * A G1 token as the browser computes it for a CSS property, such as `rgb(160, 59, 34)` for the
 * `color` of `--cc-color-brand-primary-hover`, so that it compares with a computed style. `extra`
 * adds what the property needs to compute, such as a border style for a border width.
 */
function token(
  page: Page,
  property: string,
  name: string,
  extra: Record<string, string> = {},
): Promise<string> {
  return page.evaluate(
    ([cssProperty, variable, others]) => {
      const probe = document.createElement('div');
      for (const [other, value] of Object.entries(others)) probe.style.setProperty(other, value);
      probe.style.setProperty(cssProperty, `var(${variable})`);
      document.body.append(probe);
      const value = getComputedStyle(probe).getPropertyValue(cssProperty);
      probe.remove();
      return value;
    },
    [property, name, extra] as const,
  );
}

/** A computed style of an element. */
function style(element: Locator, property: string): Promise<string> {
  return element.evaluate(
    (node, cssProperty) => getComputedStyle(node).getPropertyValue(cssProperty),
    property,
  );
}

/** Runs `read` while the mouse button is held down on `element`, as a press. */
async function whilePressed<T>(page: Page, element: Locator, read: () => Promise<T>): Promise<T> {
  await element.hover();
  await page.mouse.down();
  try {
    return await read();
  } finally {
    await page.mouse.up();
  }
}

/** The transform of a control that sinks when pressed, by `button.pressed-offset` (G2 § 0.2). */
async function sunk(page: Page): Promise<string> {
  const offset = Number.parseFloat(await token(page, 'top', '--cc-button-pressed-offset'));
  return `matrix(1, 0, 0, 1, 0, ${String(offset)})`;
}

/** The box of a checkbox, its first child, which holds the check. */
function checkboxBox(checkbox: Locator): Locator {
  return checkbox.locator(':scope > span').first();
}

for (const theme of THEMES) {
  test.describe(`${theme.global} theme`, () => {
    // D-HOVER and D-LINKSTATE (G2 § 0.2).
    test('the secondary button and the link take the hover and pressed colors of the brand', async ({
      page,
    }) => {
      for (const [id, role, properties] of [
        ['atoms-button--secondary', 'button', ['color', 'border-top-color']],
        ['atoms-link--default', 'link', ['color']],
      ] as const) {
        await openStory(page, id, theme);
        const control = page.getByRole(role);
        const hover = await token(page, 'color', '--cc-color-brand-primary-hover');
        const pressed = await token(page, 'color', '--cc-color-brand-primary-pressed');

        await control.hover();
        for (const property of properties) expect(await style(control, property)).toBe(hover);
        const whenPressed = await whilePressed(page, control, () =>
          Promise.all(properties.map((property) => style(control, property))),
        );
        expect(whenPressed).toEqual(properties.map(() => pressed));
      }
    });

    // D-STROKE: Lucide writes a stroke of 2 as an attribute, and the class of `Icon` wins over it.
    test('draws the Lucide icons and the own icons at the stroke of icon.stroke-width', async ({
      page,
    }) => {
      for (const id of ['atoms-icon--lucide-icons', 'atoms-icon--own-icons']) {
        await openStory(page, id, theme);
        const stroke = await token(page, 'stroke-width', '--cc-icon-stroke-width');
        const icons = page.locator('#storybook-root svg');

        expect(stroke).toBe('1.75px');
        expect(await icons.count()).toBeGreaterThan(0);
        const strokes = await icons.evaluateAll((svgs) =>
          svgs.map((svg) => getComputedStyle(svg).strokeWidth),
        );
        expect(new Set(strokes)).toEqual(new Set([stroke]));
      }
    });

    // D-UNDERLINE.
    test('underlines the link at link.underline-offset, 3 px from its text', async ({ page }) => {
      await openStory(page, 'atoms-link--default', theme);
      const link = page.getByRole('link');

      expect(await style(link, 'text-decoration-line')).toBe('underline');
      expect(await style(link, 'text-underline-offset')).toBe(
        await token(page, 'text-underline-offset', '--cc-link-underline-offset'),
      );
      expect(await style(link, 'text-underline-offset')).toBe('3px');
    });

    // D-EXTERNAL (G2 § 0.2 and § 2).
    test('shows the icon of the link that leaves the app, and says so in its name', async ({
      page,
    }) => {
      await openStory(page, 'atoms-link--external', theme);
      const link = page.getByRole('link', {
        name: 'Cómo cancelar con Apple (se abre fuera de la app)',
        exact: true,
      });
      const icon = link.locator('svg.lucide-external-link');

      await expect(link).toHaveAttribute('target', '_blank');
      await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
      await expect(icon).toBeVisible();
      await expect(icon).toHaveAttribute('aria-hidden', 'true');
    });

    // D-CONTROLSTATES, D-STATETOKENS and D-FIELDERROR.
    test('gives the text field the border of a control on hover and when pressed', async ({
      page,
    }) => {
      await openStory(page, 'molecules-textfield--default', theme);
      const field = page.getByRole('textbox');
      const rest = await token(page, 'color', '--cc-color-border-strong');

      expect(await style(field, 'border-top-color')).toBe(rest);
      await field.hover();
      expect(await style(field, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-control-border-hover'),
      );
      expect(await whilePressed(page, field, () => style(field, 'border-top-color'))).toBe(
        await token(page, 'color', '--cc-color-control-border-pressed'),
      );
      // It takes the focus instead of sinking.
      expect(await style(field, 'transform')).toBe('none');
    });

    test('keeps the border of the error state on the text field, also on hover', async ({
      page,
    }) => {
      await openStory(page, 'molecules-textfield--error', theme);
      const field = page.getByRole('textbox');
      const error = await token(page, 'color', '--cc-color-status-error-border');

      expect(await style(field, 'border-top-color')).toBe(error);
      await field.hover();
      expect(await style(field, 'border-top-color')).toBe(error);
      await expect(field).toHaveAttribute('aria-invalid', 'true');
    });

    // D-INACTIVE: the text of every focusable inactive control is text.secondary on surface.alt.
    test('draws the inactive text field as every inactive control, also on hover', async ({
      page,
    }) => {
      await openStory(page, 'molecules-textfield--inactive', theme);
      const field = page.getByRole('textbox');
      const secondary = await token(page, 'color', '--cc-color-text-secondary');

      await field.hover();
      expect(await style(field, 'border-top-style')).toBe('dashed');
      expect(await style(field, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-border-strong'),
      );
      expect(await style(field, 'background-color')).toBe(
        await token(page, 'background-color', '--cc-color-surface-alt'),
      );
      expect(await style(field, 'color')).toBe(secondary);
      expect(await field.evaluate((node) => getComputedStyle(node, '::placeholder').color)).toBe(
        secondary,
      );
    });

    // From the review of M1 tramo 7: pressed, the inactive field takes the focus and nothing else.
    test('keeps the inactive text field as it is when pressed, and lets nobody write in it', async ({
      page,
    }) => {
      await openStory(page, 'molecules-textfield--inactive', theme);
      const field = page.getByRole('textbox');
      const looks = () =>
        Promise.all(
          ['border-top-style', 'border-top-color', 'background-color', 'color', 'transform'].map(
            (property) => style(field, property),
          ),
        );
      const atRest = await looks();

      expect(await whilePressed(page, field, looks)).toEqual(atRest);
      expect(atRest).toEqual([
        'dashed',
        await token(page, 'color', '--cc-color-border-strong'),
        await token(page, 'background-color', '--cc-color-surface-alt'),
        await token(page, 'color', '--cc-color-text-secondary'),
        'none',
      ]);
      await expect(field).toBeFocused();
      await page.keyboard.type('La salsa');
      await expect(field).toHaveValue('');
    });

    // D-FIELDHEIGHT: the line of `body` (24), the padding of `space.stack-md` (2 × 12) and the
    // border of a control (2 × 1.5), 51 px, never under the touch size. Chromium draws a border of
    // 1.5 px as 1 px, so here the field measures 50: the test adds up what the browser draws.
    test('makes the text field as tall as its content, and never under the touch size', async ({
      page,
    }) => {
      await openStory(page, 'molecules-textfield--default', theme);
      const field = page.getByRole('textbox');
      const stackMd = await token(page, 'padding-top', '--cc-space-stack-md');
      const border = await token(page, 'border-top-width', '--cc-border-width-control', {
        'border-top-style': 'solid',
      });

      expect(await style(field, 'line-height')).toBe('24px');
      expect(await style(field, 'padding-top')).toBe(stackMd);
      expect(await style(field, 'padding-bottom')).toBe(stackMd);
      expect(await style(field, 'border-top-width')).toBe(border);
      expect(await style(field, 'border-bottom-width')).toBe(border);
      expect((await field.boundingBox())?.height).toBe(
        24 + 2 * Number.parseFloat(stackMd) + 2 * Number.parseFloat(border),
      );
      expect(await style(field, 'min-height')).toBe(
        await token(page, 'min-height', '--cc-size-touch-min'),
      );
    });

    // G2 § 0.2, D-CONTROLSCALE and D-CHECK: a box of `checkbox.size` (24 px at the base size of the
    // text) with its border of 2 px, the check of Lucide at `icon.size.xs` (16 px) and the stroke of
    // icons, and a row in `body-sm` that is never under the touch size.
    test('draws the checkbox at its sizes, with the check at icon.size.xs', async ({ page }) => {
      await openStory(page, 'atoms-checkbox--checked', theme);
      const checkbox = page.getByRole('checkbox');
      const box = checkboxBox(checkbox);
      const check = box.locator('svg.lucide-check');
      const size = Number.parseFloat(await token(page, 'width', '--cc-checkbox-size'));
      const checkSize = Number.parseFloat(await token(page, 'width', '--cc-icon-size-xs'));

      expect(await box.boundingBox()).toMatchObject({ width: size, height: size });
      expect(size).toBe(24);
      expect(await style(box, 'border-top-width')).toBe(
        await token(page, 'border-top-width', '--cc-checkbox-border-width', {
          'border-top-style': 'solid',
        }),
      );
      expect(await style(box, 'border-top-left-radius')).toBe(
        await token(page, 'border-top-left-radius', '--cc-checkbox-radius'),
      );
      expect(await style(box, 'background-color')).toBe(
        await token(page, 'background-color', '--cc-checkbox-background'),
      );
      expect(await check.boundingBox()).toMatchObject({ width: checkSize, height: checkSize });
      expect(await style(check, 'color')).toBe(await token(page, 'color', '--cc-checkbox-check'));
      expect(await style(check, 'stroke-width')).toBe(
        await token(page, 'stroke-width', '--cc-icon-stroke-width'),
      );
      expect(await style(checkbox, 'column-gap')).toBe(
        await token(page, 'column-gap', '--cc-space-stack-md'),
      );
      expect(await style(checkbox, 'font-size')).toBe(
        await token(page, 'font-size', '--cc-typography-body-sm-font-size'),
      );
      expect(await style(checkbox, 'min-height')).toBe(
        await token(page, 'min-height', '--cc-checkbox-hit-min-height'),
      );
      expect((await checkbox.boundingBox())?.height).toBeGreaterThanOrEqual(44);
    });

    test('shows no check on a checkbox that is not checked', async ({ page }) => {
      await openStory(page, 'atoms-checkbox--default', theme);
      const checkbox = page.getByRole('checkbox', { checked: false });

      await expect(checkbox.locator('svg')).toHaveCount(0);
    });

    // D-CONTROLSTATES and D-STATETOKENS.
    test('gives the box of the checkbox the border of a control on hover and when pressed, and sinks it', async ({
      page,
    }) => {
      await openStory(page, 'atoms-checkbox--default', theme);
      const checkbox = page.getByRole('checkbox');
      const box = checkboxBox(checkbox);

      expect(await style(box, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-checkbox-border'),
      );
      await checkbox.hover();
      expect(await style(box, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-control-border-hover'),
      );
      expect(
        await whilePressed(page, checkbox, () =>
          Promise.all([style(box, 'border-top-color'), style(checkbox, 'transform')]),
        ),
      ).toEqual([
        await token(page, 'color', '--cc-color-control-border-pressed'),
        await sunk(page),
      ]);
    });

    // D-INACTIVE.
    test('draws the inactive checkbox as every inactive control, also on hover and when pressed', async ({
      page,
    }) => {
      await openStory(page, 'atoms-checkbox--inactive-checked', theme);
      const checkbox = page.getByRole('checkbox');
      const box = checkboxBox(checkbox);
      const looks = () =>
        Promise.all([
          style(box, 'border-top-style'),
          style(box, 'border-top-color'),
          style(box, 'background-color'),
          style(box.locator('svg'), 'color'),
          style(checkbox, 'color'),
          style(checkbox, 'transform'),
        ]);
      const secondary = await token(page, 'color', '--cc-color-text-secondary');

      await checkbox.hover();
      expect(await looks()).toEqual([
        'dashed',
        await token(page, 'color', '--cc-checkbox-border'),
        await token(page, 'background-color', '--cc-color-surface-alt'),
        secondary,
        secondary,
        'none',
      ]);
      expect(await whilePressed(page, checkbox, looks)).toEqual(await looks());
      await expect(checkbox).toHaveAttribute('aria-checked', 'true');
    });
  });
}

// D-FIELDLIMIT, from the review of M1 tramo 7: the browser stops the details of 14b at their 500
// characters, whether a person types or pastes, so the limit needs no error. Theme does not matter.
test.describe('the text field with a limit of 500 characters', () => {
  const LIMIT = 500;

  test('stops at the limit while a person types', async ({ page }) => {
    await openStory(page, 'molecules-textfield--default', THEMES[0]);
    const field = page.getByRole('textbox');
    const nearlyFull = 'a'.repeat(LIMIT - 2);

    await field.fill(nearlyFull);
    await field.pressSequentially('bcde');

    await expect(field).toHaveValue(`${nearlyFull}bc`);
  });

  test('keeps only what fits of a pasted text', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openStory(page, 'molecules-textfield--default', THEMES[0]);
    const field = page.getByRole('textbox');
    const pasted = 'b'.repeat(LIMIT + 100);
    await page.evaluate((text) => navigator.clipboard.writeText(text), pasted);

    await field.fill('a');
    await field.press('ControlOrMeta+V');

    await expect(field).toHaveValue(`a${pasted.slice(0, LIMIT - 1)}`);
  });
});
