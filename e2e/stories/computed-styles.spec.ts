// What jsdom cannot see, measured in Chromium on the static Storybook build, in the four themes:
// the colors on hover and when pressed, the stroke of the icons, the underline of links, the link
// that leaves the app, the borders and the height of the text field and the button inside a
// password field, the sizes, states and motion of the checkbox, the switch, the onboarding options,
// the radio group, the header icon button and its link variant, the allergen tag and the tab bar,
// the place of the session in the header, and the dialog, the sheet and the toast: their sizes,
// focus, closing, drag, time and motion. Each value
// is compared with the token that it comes from, read in the same theme, so a token can change
// without touching this test, but a rule that stops reading its token fails. From the review of M1
// tramo 6, where these were only measured by hand.
import { expect, test, type Locator, type Page } from '@playwright/test';

import { THEMES, type Theme } from './themes';

/**
 * Opens a story alone, in a theme and with full or reduced motion, the two values of the toolbar
 * global of `.storybook/preview.tsx`, and waits until it has rendered in that theme. A test where
 * motion matters checks `data-motion` itself, with `expectMotion`.
 */
async function openStory(
  page: Page,
  id: string,
  theme: Theme,
  motion: 'full' | 'reduce' = 'full',
): Promise<void> {
  await page.goto(
    `/iframe.html?id=${id}&viewMode=story&globals=theme:${theme.global};motion:${motion}`,
  );
  await expect(page.locator('#storybook-root > *').first()).toBeAttached();
  await expect(page.locator('html')).toHaveAttribute('data-theme', theme.theme);
  await expect(page.locator('html')).toHaveAttribute('data-contrast', theme.contrast);
}

/** Waits until the page has the motion that a test measures, as the tokens of motion read it. */
async function expectMotion(page: Page, motion: 'full' | 'reduce'): Promise<void> {
  await expect(page.locator('html')).toHaveAttribute('data-motion', motion);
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

/** A computed style of a pseudo-element of an element, such as the border of a track's `::before`. */
function pseudoStyle(element: Locator, pseudo: string, property: string): Promise<string> {
  return element.evaluate(
    (node, [which, cssProperty]) => getComputedStyle(node, which).getPropertyValue(cssProperty),
    [pseudo, property] as const,
  );
}

/** Where an element is drawn, from the top left corner of another one, in CSS pixels. */
async function offsetWithin(inner: Locator, outer: Locator): Promise<{ x: number; y: number }> {
  const [box, container] = await Promise.all([inner.boundingBox(), outer.boundingBox()]);
  if (box === null || container === null) throw new Error('An element is not drawn');
  return { x: box.x - container.x, y: box.y - container.y };
}

/** The track of a switch, inside its touch area, and the thumb, the last thing in the track. */
function switchParts(control: Locator): { track: Locator; thumb: Locator } {
  const track = control.locator(':scope > span');
  return { track, thumb: track.locator(':scope > span').last() };
}

/** The radio of an onboarding option, its title and its help text. */
function optionParts(option: Locator): { dot: Locator; title: Locator; help: Locator } {
  const texts = option.locator(':scope > span').last().locator(':scope > span');
  return {
    dot: option.locator(':scope > span').first().locator(':scope > span'),
    title: texts.first(),
    help: texts.last(),
  };
}

/** The allergen tag of a story, its band of pattern, its icon and its text, in that order. */
function allergenTagParts(page: Page) {
  const tag = page.locator('#storybook-root > span').first();
  return {
    tag,
    band: tag.locator(':scope > span').first(),
    icon: tag.locator(':scope > svg'),
    text: tag.locator(':scope > span').last(),
  };
}

/** The tab bar of a story, its links, the open one, and the icon and the label of a link. */
function tabBarParts(page: Page) {
  const bar = page.getByRole('navigation', { name: 'Principal' });
  return {
    bar,
    tabs: bar.getByRole('link'),
    open: bar.locator('a[aria-current="page"]'),
    iconOf: (tab: Locator) => tab.locator('svg'),
    labelOf: (tab: Locator) => tab.locator(':scope > span').last(),
  };
}

/** The sizes of the switch, of its touch area, of its thumb and of its check, in px. */
async function switchSizes(page: Page) {
  const px = async (name: string) => Number.parseFloat(await token(page, 'width', name));
  const height = await px('--cc-switch-height');
  const thumb = await px('--cc-switch-thumb-size');
  return {
    width: await px('--cc-switch-width'),
    height,
    hitHeight: await px('--cc-switch-hit-height'),
    thumb,
    check: await px('--cc-switch-check-size'),
    /** How far the thumb is from every edge of the track: 3 px (D-CONTROLSIZES). */
    inset: (height - thumb) / 2,
  };
}

/** A token in px, as a number, such as `space.gutter`. */
async function pxOf(page: Page, name: string): Promise<number> {
  return Number.parseFloat(await token(page, 'width', name));
}

/** A duration token in milliseconds, as a transition reads it, such as 260 for `base`. */
async function msOf(page: Page, name: string): Promise<number> {
  return Number.parseFloat(await token(page, 'transition-duration', name)) * 1000;
}

/** A token that is a number with no unit, as the page has it, such as `motion.velocity.dismiss`. */
async function numberOf(page: Page, name: string): Promise<number> {
  return Number(
    await page.evaluate(
      (variable) => getComputedStyle(document.documentElement).getPropertyValue(variable),
      name,
    ),
  );
}

/** A transition that runs: its property, how long it lasts, its curve, and where it goes from and to. */
interface Running {
  property: string;
  duration: number;
  easing: string;
  from: string;
  to: string;
}

/**
 * The transitions of the element `target`, or of its `::backdrop`, that run right after a click on
 * the element `click`, read by the page itself as soon as React has drawn what the click asks: what
 * the click starts cannot have ended before it is read, however slow the test runner is.
 */
function transitionsAfterClick(
  page: Page,
  click: string,
  target: string,
  pseudo = '',
): Promise<Running[]> {
  return page.evaluate(
    async ([clicked, selector, which]) => {
      const button = document.querySelector(clicked);
      const element = document.querySelector(selector);
      if (!(button instanceof HTMLElement) || element === null) throw new Error('Nothing to read');
      button.click();
      // React draws what the click asks once this task ends; the transitions start with it.
      await new Promise((resolve) => setTimeout(resolve, 0));
      return element
        .getAnimations({ subtree: true })
        .filter((animation): animation is CSSTransition => animation instanceof CSSTransition)
        .filter((animation) => ((animation.effect as KeyframeEffect).pseudoElement ?? '') === which)
        .map((animation) => {
          const effect = animation.effect as KeyframeEffect;
          const [from, to] = effect.getKeyframes();
          const key = animation.transitionProperty;
          return {
            property: key,
            duration: Number(effect.getTiming().duration),
            easing: String(effect.getTiming().easing),
            from: String(from?.[key]),
            to: String(to?.[key]),
          };
        });
    },
    [click, target, pseudo] as const,
  );
}

/** The panel of a sheet, its handle, its header and its close button. */
function sheetParts(sheet: Locator) {
  const panel = sheet.locator(':scope > div');
  return {
    panel,
    handle: panel.locator(':scope > div').first(),
    header: panel.locator(':scope > div').nth(1),
    close: sheet.getByRole('button', { name: 'Cerrar' }),
  };
}

/** The toast of a story: the one that is shown, or the one that has just left. */
function toastOf(page: Page): Locator {
  return page.getByRole('status').locator(':scope > div');
}

/** Waits until nothing moves on the page any more, such as an overlay that has just closed. */
async function expectStill(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
}

/** The transitions of `property` in a list of running ones. */
const running = (transitions: Running[], property: string) =>
  transitions.filter((transition) => transition.property === property);

/** The box of an element, which must be drawn. */
async function boxOf(element: Locator) {
  const box = await element.boundingBox();
  if (box === null) throw new Error('An element is not drawn');
  return box;
}

/**
 * The parts of the form page of a story: its title, the `h1` of the screen; the lead under it; the
 * column that holds them; and the groups of the page, which follow the title and its lead.
 */
function formPageParts(page: Page) {
  const title = page.getByRole('heading', { level: 1 });
  const intro = title.locator('xpath=..');
  const column = intro.locator('xpath=..');
  return {
    title,
    lead: intro.locator(':scope > p'),
    column,
    groups: column.locator(':scope > div:not(:first-child)'),
  };
}

/** The name of the button inside a password field, the same pressed or not (D-PASSWORDEYE). */
const SHOW_PASSWORD = 'Mostrar la contraseña';

/** The password field of a story, found by its label «Contraseña», and the button inside it. */
function passwordParts(page: Page) {
  return {
    field: page.getByLabel('Contraseña', { exact: true }),
    button: page.getByRole('button', { name: SHOW_PASSWORD }),
  };
}

/** A length in px, as a computed style gives it, as a number. */
async function pxStyle(element: Locator, property: string): Promise<number> {
  return Number.parseFloat(await style(element, property));
}

/** How far each box is below the one before it, from its bottom edge to the next top edge. */
async function gapsBetween(elements: Locator[]): Promise<number[]> {
  const boxes = await Promise.all(elements.map((element) => boxOf(element)));
  return boxes.slice(1).map((box, index) => {
    const above = boxes[index];
    if (above === undefined) throw new Error('No box above');
    return box.y - above.y - above.height;
  });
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
        ['atoms-linkbutton--default', 'button', ['color']],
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

    // D-PASSWORDEYE and D-HEADERICONSTATE: the button inside a password field is a header icon
    // button, in `text.primary` on the field's surface, which keeps its color on hover and when
    // pressed, and sinks when pressed.
    test('keeps the color of the button of a password field on hover and when pressed, and sinks it', async ({
      page,
    }) => {
      await openStory(page, 'molecules-textfield--password-hidden', theme);
      const button = page.getByRole('button', { name: SHOW_PASSWORD });
      const still = await Promise.all([style(button, 'color'), style(button, 'background-color')]);

      expect(still).toEqual([
        await token(page, 'color', '--cc-color-text-primary'),
        'rgba(0, 0, 0, 0)',
      ]);
      await button.hover();
      expect([await style(button, 'color'), await style(button, 'background-color')]).toEqual(
        still,
      );
      expect(
        await whilePressed(page, button, () =>
          Promise.all([
            style(button, 'color'),
            style(button, 'background-color'),
            style(button, 'transform'),
          ]),
        ),
      ).toEqual([...still, await sunk(page)]);
    });

    // D-EYEHOVER (PO, 3/12/2026): the field and its button are one control, so the field keeps
    // the hover border of a control while the pointer is on the button.
    test('keeps the hover border on a password field while the pointer is on its button', async ({
      page,
    }) => {
      await openStory(page, 'molecules-textfield--password-hidden', theme);
      const { field, button } = passwordParts(page);

      expect(await style(field, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-border-strong'),
      );
      await button.hover();
      expect(await style(field, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-control-border-hover'),
      );
    });

    test('draws the focus ring of the theme on the button of a password field', async ({
      page,
    }) => {
      await openStory(page, 'molecules-textfield--password-shown', theme);
      const button = page.getByRole('button', { name: SHOW_PASSWORD });
      const width =
        theme.contrast === 'more' ? '--cc-focus-width-contrast-more' : '--cc-focus-width';

      await expect(button).toBeFocused();
      await expect(button).toHaveAttribute('aria-pressed', 'true');
      expect(await style(button, 'outline-style')).toBe('solid');
      expect(await style(button, 'outline-color')).toBe(
        await token(page, 'color', '--cc-color-focus-ring'),
      );
      expect(await style(button, 'outline-width')).toBe(
        await token(page, 'outline-width', width, { 'outline-style': 'solid' }),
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

    // D-INACTIVE and G2 § 0.2: a dashed border of 1.5 `border.strong`, which Chromium draws as 1 px.
    test('draws the inactive checkbox as every inactive control, also on hover and when pressed', async ({
      page,
    }) => {
      await openStory(page, 'atoms-checkbox--inactive-checked', theme);
      const checkbox = page.getByRole('checkbox');
      const box = checkboxBox(checkbox);
      const looks = () =>
        Promise.all([
          style(box, 'border-top-style'),
          style(box, 'border-top-width'),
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
        await token(page, 'border-top-width', '--cc-border-width-control', {
          'border-top-style': 'solid',
        }),
        await token(page, 'color', '--cc-color-border-strong'),
        await token(page, 'background-color', '--cc-color-surface-alt'),
        secondary,
        secondary,
        'none',
      ]);
      expect(await whilePressed(page, checkbox, looks)).toEqual(await looks());
      await expect(checkbox).toHaveAttribute('aria-checked', 'true');
    });

    // G2 § 0.2, D-CONTROLSIZES and D-SWITCHOFF: a track of 52 × 32 in a touch area 44 high, its
    // inner border, and a thumb of 26 at 3 px from the track, `text.secondary` and with no icon.
    test('draws the off switch at its sizes, with its thumb at the start', async ({ page }) => {
      await openStory(page, 'molecules-switch--off', theme);
      const control = page.getByRole('switch', { name: 'Racha en riesgo', checked: false });
      const { track, thumb } = switchParts(control);
      const size = await switchSizes(page);

      expect((await control.boundingBox())?.height).toBe(size.hitHeight);
      expect(await track.boundingBox()).toMatchObject({ width: size.width, height: size.height });
      expect(await thumb.boundingBox()).toMatchObject({ width: size.thumb, height: size.thumb });
      expect(await offsetWithin(thumb, track)).toEqual({ x: size.inset, y: size.inset });
      expect(await style(track, 'background-color')).toBe(
        await token(page, 'background-color', '--cc-color-surface-alt'),
      );
      expect(await pseudoStyle(track, '::before', 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-border-strong'),
      );
      expect(await pseudoStyle(track, '::before', 'border-top-width')).toBe(
        await token(page, 'border-top-width', '--cc-border-width-control', {
          'border-top-style': 'solid',
        }),
      );
      expect(await style(thumb, 'background-color')).toBe(
        await token(page, 'background-color', '--cc-color-text-secondary'),
      );
      await expect(control.locator('svg')).toHaveCount(0);
    });

    // G2 § 0.2 and D-CHECK: the colors of the primary button, the thumb at the other end, and the
    // check at `icon.size.xs` where the thumb is when off.
    test('draws the on switch in the brand, with its thumb at the end and the check', async ({
      page,
    }) => {
      await openStory(page, 'molecules-switch--on', theme);
      const control = page.getByRole('switch', { name: 'Racha en riesgo', checked: true });
      const { track, thumb } = switchParts(control);
      const check = track.locator('svg.lucide-check');
      const size = await switchSizes(page);
      const onPrimary = await token(page, 'color', '--cc-color-brand-on-primary');

      expect(await offsetWithin(thumb, track)).toEqual({
        x: size.width - size.thumb - size.inset,
        y: size.inset,
      });
      expect(await style(track, 'background-color')).toBe(
        await token(page, 'background-color', '--cc-color-brand-primary'),
      );
      expect(await pseudoStyle(track, '::before', 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-brand-primary-border'),
      );
      expect(await style(thumb, 'background-color')).toBe(onPrimary);
      expect(await check.boundingBox()).toMatchObject({ width: size.check, height: size.check });
      expect(await offsetWithin(check, track)).toEqual({
        x: (size.height - size.check) / 2,
        y: (size.height - size.check) / 2,
      });
      expect(await style(check, 'color')).toBe(onPrimary);
      expect(await style(check, 'stroke-width')).toBe(
        await token(page, 'stroke-width', '--cc-icon-stroke-width'),
      );
    });

    // G1 § 6: `motion.duration.fast` with the standard curve, and 0 with reduced motion, so the
    // thumb is at the end as soon as the switch turns on.
    test('moves the thumb of the switch in motion.duration.fast, and at once with reduced motion', async ({
      page,
    }) => {
      await openStory(page, 'molecules-switch--off', theme);
      await expectMotion(page, 'full');
      const { thumb } = switchParts(page.getByRole('switch'));

      expect(await style(thumb, 'transition-property')).toBe('transform');
      expect(await style(thumb, 'transition-duration')).toBe(
        await token(page, 'transition-duration', '--cc-motion-duration-fast'),
      );
      expect(await style(thumb, 'transition-timing-function')).toBe(
        await token(page, 'transition-timing-function', '--cc-motion-easing-standard'),
      );

      await openStory(page, 'molecules-switch--off', theme, 'reduce');
      await expectMotion(page, 'reduce');
      const control = page.getByRole('switch');
      const { track, thumb: reduced } = switchParts(control);
      expect(await style(reduced, 'transition-duration')).toBe('0s');
      const size = await switchSizes(page);
      await control.click();
      await expect(control).toHaveAttribute('aria-checked', 'true');
      expect((await offsetWithin(reduced, track)).x).toBe(size.width - size.thumb - size.inset);
    });

    // D-CONTROLSTATES: on, the track takes the hover and pressed colors of the primary button.
    test('gives the on switch the hover and pressed colors of the primary button, and sinks it', async ({
      page,
    }) => {
      await openStory(page, 'molecules-switch--on', theme);
      const control = page.getByRole('switch');
      const { track } = switchParts(control);

      await control.hover();
      expect(await style(track, 'background-color')).toBe(
        await token(page, 'background-color', '--cc-color-brand-primary-hover'),
      );
      expect(
        await whilePressed(page, control, () =>
          Promise.all([style(track, 'background-color'), style(control, 'transform')]),
        ),
      ).toEqual([
        await token(page, 'background-color', '--cc-color-brand-primary-pressed'),
        await sunk(page),
      ]);
    });

    // D-CONTROLSTATES and D-STATETOKENS: off, the border of the track takes those of a control.
    test('gives the off switch the border of a control on hover and when pressed, and sinks it', async ({
      page,
    }) => {
      await openStory(page, 'molecules-switch--off', theme);
      const control = page.getByRole('switch');
      const { track } = switchParts(control);

      await control.hover();
      expect(await pseudoStyle(track, '::before', 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-control-border-hover'),
      );
      expect(
        await whilePressed(page, control, () =>
          Promise.all([
            pseudoStyle(track, '::before', 'border-top-color'),
            style(control, 'transform'),
          ]),
        ),
      ).toEqual([
        await token(page, 'color', '--cc-color-control-border-pressed'),
        await sunk(page),
      ]);
    });

    // D-INACTIVE.
    test('draws the inactive switch as every inactive control, also on hover and when pressed', async ({
      page,
    }) => {
      await openStory(page, 'molecules-switch--inactive-on', theme);
      const control = page.getByRole('switch');
      const { track, thumb } = switchParts(control);
      const looks = () =>
        Promise.all([
          style(track, 'background-color'),
          pseudoStyle(track, '::before', 'border-top-style'),
          pseudoStyle(track, '::before', 'border-top-color'),
          style(thumb, 'background-color'),
          style(track.locator('svg'), 'color'),
          style(page.getByText('Racha en riesgo'), 'color'),
          style(control, 'transform'),
        ]);
      const secondary = await token(page, 'color', '--cc-color-text-secondary');

      await control.hover();
      expect(await looks()).toEqual([
        await token(page, 'background-color', '--cc-color-surface-alt'),
        'dashed',
        await token(page, 'color', '--cc-color-border-strong'),
        secondary,
        secondary,
        secondary,
        'none',
      ]);
      expect(await whilePressed(page, control, looks)).toEqual(await looks());
      await expect(control).toHaveAttribute('aria-checked', 'true');
    });

    // G1 § 3.5: the ring goes around the track, and not around the touch area.
    test('draws the focus ring of the theme around the track of the switch', async ({ page }) => {
      await openStory(page, 'molecules-switch--focused', theme);
      const control = page.getByRole('switch');
      const { track } = switchParts(control);
      const width =
        theme.contrast === 'more' ? '--cc-focus-width-contrast-more' : '--cc-focus-width';

      await expect(control).toBeFocused();
      expect(await style(control, 'outline-style')).toBe('none');
      expect(await style(track, 'outline-style')).toBe('solid');
      expect(await style(track, 'outline-color')).toBe(
        await token(page, 'color', '--cc-color-focus-ring'),
      );
      expect(await style(track, 'outline-width')).toBe(
        await token(page, 'outline-width', width, { 'outline-style': 'solid' }),
      );
      expect(await style(track, 'outline-offset')).toBe(
        await token(page, 'outline-offset', '--cc-focus-offset'),
      );
    });

    // G2 § 0.2 and § 4, D-CONTROLSIZES, D-CONTROLSCALE and D-SPACING14: a card of 96 at least
    // with its padding and border, and a radio of 22 with its ring of 2, on the first line of the
    // title and `space.stack-md` before the text.
    test('draws each onboarding option as a card at its sizes, with its radio on the first line', async ({
      page,
    }) => {
      await openStory(page, 'molecules-onboardingoptions--default', theme);
      const option = page.getByRole('radio', { name: 'Cocino por gusto o de vez en cuando' });
      const { dot, title } = optionParts(option);
      const radioSize = await token(page, 'width', '--cc-radio-size');
      const lineHeight = Number.parseFloat(await style(title, 'line-height'));

      expect(await style(option, 'min-height')).toBe(
        await token(page, 'min-height', '--cc-onboarding-option-min-height'),
      );
      expect((await option.boundingBox())?.height).toBeGreaterThanOrEqual(96);
      expect(await style(option, 'padding-top')).toBe(
        await token(page, 'padding-top', '--cc-space-stack-lg'),
      );
      expect(await style(option, 'border-top-width')).toBe(
        await token(page, 'border-top-width', '--cc-onboarding-option-border-width', {
          'border-top-style': 'solid',
        }),
      );
      expect(await style(option, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-border-strong'),
      );
      expect(await style(option, 'border-top-left-radius')).toBe(
        await token(page, 'border-top-left-radius', '--cc-onboarding-option-radius'),
      );
      expect(await style(option, 'background-color')).toBe(
        await token(page, 'background-color', '--cc-color-surface-raised'),
      );
      expect(await style(option, 'column-gap')).toBe(
        await token(page, 'column-gap', '--cc-space-stack-md'),
      );
      expect(await dot.boundingBox()).toMatchObject({
        width: Number.parseFloat(radioSize),
        height: Number.parseFloat(radioSize),
      });
      expect(radioSize).toBe('22px');
      expect(await style(dot, 'border-top-width')).toBe(
        await token(page, 'border-top-width', '--cc-radio-border-width', {
          'border-top-style': 'solid',
        }),
      );
      expect((await offsetWithin(dot, title)).y).toBe(
        (lineHeight - Number.parseFloat(radioSize)) / 2,
      );
      expect(await pseudoStyle(dot, '::after', 'content')).toBe('none');
    });

    // G2 § 0.2 and the board's `.opt.on` (17b): a border of 2.5 in the brand, less padding, so the
    // card keeps its size and the text stays put, and the dot in `brand.primary-text`.
    test('draws the chosen onboarding option with its brand border and its dot, at the same size', async ({
      page,
    }) => {
      await openStory(page, 'molecules-onboardingoptions--chosen', theme);
      const chosen = page.getByRole('radio', { checked: true });
      const other = page.getByRole('radio', { checked: false });
      const px = async (name: string) => Number.parseFloat(await token(page, 'width', name));
      const padding =
        (await px('--cc-space-stack-lg')) -
        ((await px('--cc-onboarding-option-border-width-selected')) -
          (await px('--cc-onboarding-option-border-width')));
      const { dot } = optionParts(chosen);

      await expect(chosen).toHaveAccessibleName('Cocino a diario o de forma profesional');
      expect(await style(chosen, 'border-top-width')).toBe(
        await token(page, 'border-top-width', '--cc-onboarding-option-border-width-selected', {
          'border-top-style': 'solid',
        }),
      );
      expect(await style(chosen, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-brand-primary-border'),
      );
      expect(await style(chosen, 'padding-top')).toBe(`${String(padding)}px`);
      expect(padding).toBe(15);
      const [chosenBox, otherBox] = await Promise.all([chosen.boundingBox(), other.boundingBox()]);
      expect([chosenBox?.width, chosenBox?.height]).toEqual([otherBox?.width, otherBox?.height]);
      expect(await offsetWithin(optionParts(chosen).title, chosen)).toEqual(
        await offsetWithin(optionParts(other).title, other),
      );
      expect(await style(dot, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-brand-primary-border'),
      );
      expect(await pseudoStyle(dot, '::after', 'width')).toBe(
        await token(page, 'width', '--cc-radio-dot-size'),
      );
      expect(await pseudoStyle(dot, '::after', 'background-color')).toBe(
        await token(page, 'background-color', '--cc-color-brand-primary-text'),
      );
    });

    // D-CONTROLSTATES and D-STATETOKENS.
    test('gives an onboarding option the border of a control on hover and when pressed, and sinks it', async ({
      page,
    }) => {
      await openStory(page, 'molecules-onboardingoptions--default', theme);
      const option = page.getByRole('radio').first();

      await option.hover();
      expect(await style(option, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-control-border-hover'),
      );
      expect(
        await whilePressed(page, option, () =>
          Promise.all([style(option, 'border-top-color'), style(option, 'transform')]),
        ),
      ).toEqual([
        await token(page, 'color', '--cc-color-control-border-pressed'),
        await sunk(page),
      ]);
    });

    test('keeps the brand border of the chosen onboarding option on hover and when pressed', async ({
      page,
    }) => {
      await openStory(page, 'molecules-onboardingoptions--chosen', theme);
      const chosen = page.getByRole('radio', { checked: true });
      const brand = await token(page, 'color', '--cc-color-brand-primary-border');

      await chosen.hover();
      expect(await style(chosen, 'border-top-color')).toBe(brand);
      expect(
        await whilePressed(page, chosen, () =>
          Promise.all([style(chosen, 'border-top-color'), style(chosen, 'transform')]),
        ),
      ).toEqual([brand, await sunk(page)]);
    });

    // D-INACTIVE.
    test('draws the inactive onboarding options as every inactive control, also on hover and when pressed', async ({
      page,
    }) => {
      await openStory(page, 'molecules-onboardingoptions--inactive-chosen', theme);
      const chosen = page.getByRole('radio', { checked: true });
      const { dot, title, help } = optionParts(chosen);
      const looks = () =>
        Promise.all([
          style(chosen, 'border-top-style'),
          style(chosen, 'border-top-width'),
          style(chosen, 'border-top-color'),
          style(chosen, 'background-color'),
          style(title, 'color'),
          style(help, 'color'),
          pseudoStyle(dot, '::after', 'background-color'),
          style(chosen, 'transform'),
        ]);
      const secondary = await token(page, 'color', '--cc-color-text-secondary');

      await chosen.hover();
      expect(await looks()).toEqual([
        'dashed',
        await token(page, 'border-top-width', '--cc-onboarding-option-border-width', {
          'border-top-style': 'solid',
        }),
        await token(page, 'color', '--cc-color-border-strong'),
        await token(page, 'background-color', '--cc-color-surface-alt'),
        secondary,
        secondary,
        secondary,
        'none',
      ]);
      expect(await whilePressed(page, chosen, looks)).toEqual(await looks());
      await expect(page.getByRole('radio', { checked: true })).toHaveCount(1);
      await expect(chosen).toHaveAccessibleName('Cocino a diario o de forma profesional');
    });

    test('draws the focus ring of the theme on an onboarding option', async ({ page }) => {
      await openStory(page, 'molecules-onboardingoptions--focused', theme);
      const option = page.getByRole('radio').first();
      const width =
        theme.contrast === 'more' ? '--cc-focus-width-contrast-more' : '--cc-focus-width';

      await expect(option).toBeFocused();
      expect(await style(option, 'outline-style')).toBe('solid');
      expect(await style(option, 'outline-color')).toBe(
        await token(page, 'color', '--cc-color-focus-ring'),
      );
      expect(await style(option, 'outline-width')).toBe(
        await token(page, 'outline-width', width, { 'outline-style': 'solid' }),
      );
    });

    // G2 § 14 (D-ACCSHEET), as the motives of 14b: a row of `size.touch.min` or more per option,
    // the radio of 22 with its ring of 2 in `border.strong`, `space.stack-md` before its text, the
    // legend in `label` and the help line in `caption` and `text.secondary`.
    test('draws a radio group with its rows, its radios, its legend and its help line', async ({
      page,
    }) => {
      await openStory(page, 'molecules-radiogroup--default', theme);
      const group = page.getByRole('group', { name: 'Contraste' });
      const normal = page.getByRole('radio', { name: 'Normal' });
      const row = normal.locator('xpath=..');
      const radioSize = await token(page, 'width', '--cc-radio-size');

      await expect(group).toHaveAccessibleDescription(
        'Con «Más contraste», los textos y los bordes destacan más sobre el fondo.',
      );
      expect(await style(row, 'min-height')).toBe(
        await token(page, 'min-height', '--cc-size-touch-min'),
      );
      for (const each of await group.locator('label').all()) {
        expect((await boxOf(each)).height).toBeGreaterThanOrEqual(44);
      }
      expect(await style(row, 'column-gap')).toBe(
        await token(page, 'column-gap', '--cc-space-stack-md'),
      );
      expect(await style(row, 'color')).toBe(await token(page, 'color', '--cc-color-text-primary'));
      expect(await boxOf(normal)).toMatchObject({
        width: Number.parseFloat(radioSize),
        height: Number.parseFloat(radioSize),
      });
      expect(radioSize).toBe('22px');
      expect(await style(normal, 'border-top-width')).toBe(
        await token(page, 'border-top-width', '--cc-radio-border-width', {
          'border-top-style': 'solid',
        }),
      );
      expect(await style(normal, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-border-strong'),
      );
      expect(await pseudoStyle(normal, '::before', 'content')).toBe('none');
      expect(await style(group.locator('legend'), 'font-size')).toBe(
        await token(page, 'font-size', '--cc-typography-label-font-size'),
      );
      const help = group.locator('p');
      expect(await style(help, 'color')).toBe(
        await token(page, 'color', '--cc-color-text-secondary'),
      );
      expect(await style(help, 'font-size')).toBe(
        await token(page, 'font-size', '--cc-typography-caption-font-size'),
      );
    });

    // Chosen, the ring in the brand and the dot of `radio.dot-size` in `brand.primary-text`, which
    // it keeps on hover and when pressed, as the chosen onboarding option.
    test('draws the chosen radio with its brand ring and its dot, also on hover and when pressed', async ({
      page,
    }) => {
      await openStory(page, 'molecules-radiogroup--chosen', theme);
      const chosen = page.getByRole('radio', { checked: true });
      const row = chosen.locator('xpath=..');
      const brand = await token(page, 'color', '--cc-color-brand-primary-border');
      const dotSize = await token(page, 'width', '--cc-radio-dot-size');

      await expect(chosen).toHaveAccessibleName('Más contraste');
      expect(await style(chosen, 'border-top-color')).toBe(brand);
      expect(await pseudoStyle(chosen, '::before', 'background-color')).toBe(
        await token(page, 'background-color', '--cc-color-brand-primary-text'),
      );
      expect(await pseudoStyle(chosen, '::before', 'width')).toBe(dotSize);
      expect(await pseudoStyle(chosen, '::before', 'height')).toBe(dotSize);

      await row.hover();
      expect(await style(chosen, 'border-top-color')).toBe(brand);
      expect(
        await whilePressed(page, row, () =>
          Promise.all([style(chosen, 'border-top-color'), style(row, 'transform')]),
        ),
      ).toEqual([brand, await sunk(page)]);
    });

    // D-CONTROLSTATES and D-STATETOKENS.
    test('gives the ring of a radio the borders of a control on hover and when pressed, and sinks its row', async ({
      page,
    }) => {
      await openStory(page, 'molecules-radiogroup--default', theme);
      const normal = page.getByRole('radio', { name: 'Normal' });
      const row = normal.locator('xpath=..');

      await row.hover();
      expect(await style(normal, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-control-border-hover'),
      );
      expect(
        await whilePressed(page, row, () =>
          Promise.all([style(normal, 'border-top-color'), style(row, 'transform')]),
        ),
      ).toEqual([
        await token(page, 'color', '--cc-color-control-border-pressed'),
        await sunk(page),
      ]);
    });

    test('draws the focus ring of the theme round the row of the focused radio', async ({
      page,
    }) => {
      await openStory(page, 'molecules-radiogroup--focused', theme);
      const chosen = page.getByRole('radio', { checked: true });
      const row = chosen.locator('xpath=..');
      const width =
        theme.contrast === 'more' ? '--cc-focus-width-contrast-more' : '--cc-focus-width';

      await expect(chosen).toBeFocused();
      expect(await style(chosen, 'outline-style')).toBe('none');
      expect(await style(row, 'outline-style')).toBe('solid');
      expect(await style(row, 'outline-color')).toBe(
        await token(page, 'color', '--cc-color-focus-ring'),
      );
      expect(await style(row, 'outline-width')).toBe(
        await token(page, 'outline-width', width, { 'outline-style': 'solid' }),
      );
    });

    // D-HEADERICON: a header icon button of 44 × 44 at least, round, in `text.primary`, with its
    // icon at `icon.size.md`, on the page and on a sheet.
    for (const story of ['on-the-page', 'on-a-sheet']) {
      test(`draws the header icon button at its sizes, ${story}`, async ({ page }) => {
        await openStory(page, `atoms-iconbutton--${story}`, theme);
        const button = page.getByRole('button', { name: 'Cerrar' });
        const box = await boxOf(button);
        const touch = await pxOf(page, '--cc-size-touch-min');
        const icon = await pxOf(page, '--cc-icon-size-md');

        expect(box.width).toBeGreaterThanOrEqual(touch);
        expect(box.height).toBeGreaterThanOrEqual(touch);
        expect(await style(button, 'color')).toBe(
          await token(page, 'color', '--cc-color-text-primary'),
        );
        expect(await style(button, 'background-color')).toBe('rgba(0, 0, 0, 0)');
        expect(await style(button, 'border-top-left-radius')).toBe(
          await token(page, 'border-top-left-radius', '--cc-radius-chip'),
        );
        expect(await boxOf(button.locator('svg'))).toMatchObject({ width: icon, height: icon });
      });
    }

    // G2 § 0.2 and § 15, c16 and c10: «Perfil» and «Volver», the link variant of the header icon
    // button, with its sizes, its colors and its radius, from the same rules.
    for (const [story, name] of [
      ['profile', 'Perfil'],
      ['back', 'Volver'],
    ] as const) {
      test(`draws the header icon link at the sizes of the header icon button, ${story}`, async ({
        page,
      }) => {
        await openStory(page, `atoms-iconlink--${story}`, theme);
        const link = page.getByRole('link', { name });
        const box = await boxOf(link);
        const touch = await pxOf(page, '--cc-size-touch-min');
        const icon = await pxOf(page, '--cc-icon-size-md');

        expect(box.width).toBeGreaterThanOrEqual(touch);
        expect(box.height).toBeGreaterThanOrEqual(touch);
        expect(await style(link, 'color')).toBe(
          await token(page, 'color', '--cc-color-text-primary'),
        );
        expect(await style(link, 'background-color')).toBe('rgba(0, 0, 0, 0)');
        expect(await style(link, 'border-top-left-radius')).toBe(
          await token(page, 'border-top-left-radius', '--cc-radius-chip'),
        );
        expect(await boxOf(link.locator('svg'))).toMatchObject({ width: icon, height: icon });
      });
    }

    // D-HEADERICONSTATE, for the link variant too: no color on hover or when pressed, and it sinks.
    test('keeps the color of the header icon link on hover and when pressed, and sinks it', async ({
      page,
    }) => {
      await openStory(page, 'atoms-iconlink--profile', theme);
      const link = page.getByRole('link', { name: 'Perfil' });
      const still = await Promise.all([style(link, 'color'), style(link, 'background-color')]);

      await link.hover();
      expect([await style(link, 'color'), await style(link, 'background-color')]).toEqual(still);
      expect(
        await whilePressed(page, link, () =>
          Promise.all([
            style(link, 'color'),
            style(link, 'background-color'),
            style(link, 'transform'),
          ]),
        ),
      ).toEqual([...still, await sunk(page)]);
    });

    test('draws the focus ring of the theme on the header icon link', async ({ page }) => {
      await openStory(page, 'atoms-iconlink--focused', theme);
      const link = page.getByRole('link', { name: 'Perfil' });
      const width =
        theme.contrast === 'more' ? '--cc-focus-width-contrast-more' : '--cc-focus-width';

      await expect(link).toBeFocused();
      expect(await style(link, 'outline-style')).toBe('solid');
      expect(await style(link, 'outline-color')).toBe(
        await token(page, 'color', '--cc-color-focus-ring'),
      );
      expect(await style(link, 'outline-width')).toBe(
        await token(page, 'outline-width', width, { 'outline-style': 'solid' }),
      );
    });

    // G2 § 15, c16 and ADR-0011: before the page knows the session, the place of «Iniciar sesión» in
    // the header is already there, empty, at the touch size, so that the header does not move when the
    // session is known. With a session it stays so: the way to Ajustes is a tab (M4).
    for (const status of ['unknown', 'signed-in']) {
      test(`keeps the place of the session, empty, at the touch size: ${status}`, async ({
        page,
      }) => {
        await openStory(page, `features-sessionslot--${status}`, theme);
        const touch = await pxOf(page, '--cc-size-touch-min');

        const place = page.locator('#storybook-root > *').first();

        expect(await boxOf(place)).toMatchObject({ width: touch, height: touch });
        await expect(place.locator('*')).toHaveCount(0);
      });
    }

    test('fills the place of the session with «Iniciar sesión», at least at the touch size', async ({
      page,
    }) => {
      await openStory(page, 'features-sessionslot--signed-out', theme);
      const touch = await pxOf(page, '--cc-size-touch-min');

      const place = await boxOf(page.locator('#storybook-root > *').first());
      const link = await boxOf(page.getByRole('link', { name: 'Iniciar sesión' }));

      expect(link.width).toBeGreaterThanOrEqual(touch);
      expect(link.height).toBeGreaterThanOrEqual(touch);
      expect(place).toMatchObject({ width: link.width, height: link.height });
    });

    // D-HEADERICONSTATE: as the neutral button, it keeps its color on hover and when pressed, and
    // sinks when pressed.
    test('keeps the color of the header icon button on hover and when pressed, and sinks it', async ({
      page,
    }) => {
      await openStory(page, 'atoms-iconbutton--on-the-page', theme);
      const button = page.getByRole('button', { name: 'Cerrar' });
      const still = await Promise.all([style(button, 'color'), style(button, 'background-color')]);

      await button.hover();
      expect([await style(button, 'color'), await style(button, 'background-color')]).toEqual(
        still,
      );
      expect(
        await whilePressed(page, button, () =>
          Promise.all([
            style(button, 'color'),
            style(button, 'background-color'),
            style(button, 'transform'),
          ]),
        ),
      ).toEqual([...still, await sunk(page)]);
    });

    test('draws the focus ring of the theme on the header icon button', async ({ page }) => {
      await openStory(page, 'atoms-iconbutton--focused', theme);
      const button = page.getByRole('button', { name: 'Cerrar' });
      const width =
        theme.contrast === 'more' ? '--cc-focus-width-contrast-more' : '--cc-focus-width';

      await expect(button).toBeFocused();
      expect(await style(button, 'outline-style')).toBe('solid');
      expect(await style(button, 'outline-color')).toBe(
        await token(page, 'color', '--cc-color-focus-ring'),
      );
      expect(await style(button, 'outline-width')).toBe(
        await token(page, 'outline-width', width, { 'outline-style': 'solid' }),
      );
    });

    // G2 § 10 and the board's `.alg`, with D-SMALLMEASURES: neutral, 36 px at least, its gap of
    // `space.stack-sm`, its end padding of `space.stack-md`, its text in `typography.label` and its
    // icon at the size of that text (D-ICONSIZE).
    test('draws the allergen tag at its sizes, in the neutral colors of allergen', async ({
      page,
    }) => {
      await openStory(page, 'atoms-allergentag--contains', theme);
      const { tag, icon, text } = allergenTagParts(page);
      const fg = await token(page, 'color', '--cc-color-allergen-fg');

      await expect(tag).toHaveText('Contiene: huevo');
      expect(await style(tag, 'min-height')).toBe(
        await token(page, 'min-height', '--cc-allergen-tag-min-height'),
      );
      expect((await tag.boundingBox())?.height).toBeGreaterThanOrEqual(
        Number.parseFloat(await token(page, 'min-height', '--cc-allergen-tag-min-height')),
      );
      expect(await style(tag, 'border-top-width')).toBe(
        await token(page, 'border-top-width', '--cc-border-width-control', {
          'border-top-style': 'solid',
        }),
      );
      expect(await style(tag, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-allergen-border'),
      );
      expect(await style(tag, 'border-top-left-radius')).toBe(
        await token(page, 'border-top-left-radius', '--cc-radius-badge'),
      );
      expect(await style(tag, 'background-color')).toBe(
        await token(page, 'background-color', '--cc-color-allergen-bg'),
      );
      expect(await style(tag, 'color')).toBe(fg);
      expect(await style(tag, 'column-gap')).toBe(
        await token(page, 'column-gap', '--cc-space-stack-sm'),
      );
      expect(await style(tag, 'padding-right')).toBe(
        await token(page, 'padding-right', '--cc-space-stack-md'),
      );
      expect(await style(tag, 'font-size')).toBe(
        await token(page, 'font-size', '--cc-typography-label-font-size'),
      );
      expect(await style(tag, 'font-weight')).toBe(
        await token(page, 'font-weight', '--cc-typography-label-font-weight'),
      );
      expect(await style(text, 'padding-top')).toBe(
        await token(page, 'padding-top', '--cc-space-stack-xs'),
      );
      const fontSize = Number.parseFloat(await style(tag, 'font-size'));
      expect(await icon.boundingBox()).toMatchObject({ width: fontSize, height: fontSize });
      expect(await style(icon, 'color')).toBe(fg);
      await expect(icon).toHaveAttribute('aria-hidden', 'true');
    });

    // G2 § 0.4 (E05, note 1) and D-SMALLMEASURES: a band of 14 px with a hairline at its end and the
    // pattern of the board in `allergen.border`, the same for «Sin alérgenos…», and one of its own
    // for each level of spice (D-SPICE).
    test('draws the band of the allergen tag with its pattern, one for each kind', async ({
      page,
    }) => {
      const patterns: string[] = [];
      for (const id of [
        'atoms-allergentag--contains',
        'atoms-allergentag--none',
        'atoms-allergentag--spice-low',
        'atoms-allergentag--spice-medium',
        'atoms-allergentag--spice-high',
      ]) {
        await openStory(page, id, theme);
        const { tag, band } = allergenTagParts(page);
        const border = await token(page, 'color', '--cc-color-allergen-border');

        expect((await band.boundingBox())?.width, id).toBe(
          Number.parseFloat(await token(page, 'width', '--cc-allergen-tag-pattern-width')) +
            Number.parseFloat(
              await token(page, 'border-right-width', '--cc-border-width-hairline', {
                'border-right-style': 'solid',
              }),
            ),
        );
        expect((await band.boundingBox())?.height, id).toBe(
          ((await tag.boundingBox())?.height ?? 0) -
            2 * Number.parseFloat(await style(tag, 'border-top-width')),
        );
        expect(await style(band, 'border-right-color'), id).toBe(border);
        await expect(band).toHaveAttribute('aria-hidden', 'true');
        const pattern = await style(band, 'background-image');
        expect(pattern, id).toContain(border);
        patterns.push(pattern);
      }
      // «Contiene» and «Sin alérgenos» share the rings; each level of spice has its own pattern.
      expect(patterns[1]).toBe(patterns[0]);
      expect(new Set(patterns).size).toBe(4);
    });

    // The board's `.tabbar`, with D-SAFEAREA and D-SMALLMEASURES: `surface.raised` with a hairline
    // of `border.subtle` on top, and four tabs of the same width, `size.touch.detail` high, each
    // with its icon at `icon.size.md` and its label in `tabbar.label`.
    test('draws the tab bar at its sizes, with its hairline and its padding', async ({ page }) => {
      await openStory(page, 'molecules-tabbar--explore', theme);
      const { bar, tabs, iconOf, labelOf } = tabBarParts(page);
      const stackXs = await token(page, 'padding-top', '--cc-space-stack-xs');
      const detail = Number.parseFloat(await token(page, 'min-height', '--cc-size-touch-detail'));
      const iconSize = Number.parseFloat(await token(page, 'width', '--cc-icon-size-md'));

      expect(await style(bar, 'background-color')).toBe(
        await token(page, 'background-color', '--cc-color-surface-raised'),
      );
      expect(await style(bar, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-border-subtle'),
      );
      expect(await style(bar, 'border-top-width')).toBe(
        await token(page, 'border-top-width', '--cc-border-width-hairline', {
          'border-top-style': 'solid',
        }),
      );
      expect(await style(bar, 'padding-top')).toBe(stackXs);
      // `space.stack-xs` and the safe area, which is 0 on a desktop browser.
      expect(await style(bar, 'padding-bottom')).toBe(stackXs);
      await expect(tabs).toHaveCount(4);
      const widths = new Set<number>();
      for (const tab of await tabs.all()) {
        const box = await tab.boundingBox();
        expect(box?.height).toBeGreaterThanOrEqual(detail);
        widths.add(Math.round(box?.width ?? 0));
        expect(await iconOf(tab).boundingBox()).toMatchObject({
          width: iconSize,
          height: iconSize,
        });
        expect(await style(labelOf(tab), 'font-size')).toBe(
          await token(page, 'font-size', '--cc-tabbar-label-font-size'),
        );
      }
      expect(widths.size).toBe(1);
    });

    // D-TABSTATE: the open tab in `brand.primary-text`, with the 800 weight and the indicator bar,
    // and its icon at the stroke of every icon, with no fill; the others in `text.secondary`.
    test('draws the open tab with the brand color, the 800 weight and the indicator bar', async ({
      page,
    }) => {
      await openStory(page, 'molecules-tabbar--recipes', theme);
      const { tabs, open, iconOf, labelOf } = tabBarParts(page);
      const brand = await token(page, 'color', '--cc-color-brand-primary-text');

      await expect(open).toHaveAccessibleName('Recetario');
      await expect(open).toHaveAttribute('aria-current', 'page');
      expect(await style(open, 'color')).toBe(brand);
      expect(await style(labelOf(open), 'font-weight')).toBe(
        await token(page, 'font-weight', '--cc-font-weight-extrabold'),
      );
      expect(await style(iconOf(open), 'fill')).toBe('none');
      expect(await style(iconOf(open), 'stroke-width')).toBe(
        await token(page, 'stroke-width', '--cc-icon-stroke-width'),
      );
      const indicatorWidth = await token(page, 'width', '--cc-tabbar-indicator-width');
      const openWidth = (await open.boundingBox())?.width ?? 0;
      expect(await pseudoStyle(open, '::before', 'width')).toBe(indicatorWidth);
      expect(await pseudoStyle(open, '::before', 'height')).toBe(
        await token(page, 'height', '--cc-tabbar-indicator-height'),
      );
      expect(await pseudoStyle(open, '::before', 'background-color')).toBe(brand);
      expect(await pseudoStyle(open, '::before', 'border-top-left-radius')).toBe(
        await token(page, 'border-top-left-radius', '--cc-radius-chip'),
      );
      // At the top of the bar, right under its hairline, and in the middle of the tab.
      expect(await pseudoStyle(open, '::before', 'top')).toBe(
        `-${await token(page, 'padding-top', '--cc-space-stack-xs')}`,
      );
      expect(Number.parseFloat(await pseudoStyle(open, '::before', 'margin-left'))).toBeCloseTo(
        (openWidth - Number.parseFloat(indicatorWidth)) / 2,
      );

      const others = (await tabs.all()).filter((_, index) => index !== 2);
      for (const tab of others) {
        expect(await tab.getAttribute('aria-current')).toBeNull();
        expect(await style(tab, 'color')).toBe(
          await token(page, 'color', '--cc-color-text-secondary'),
        );
        expect(await style(labelOf(tab), 'font-weight')).toBe(
          await token(page, 'font-weight', '--cc-tabbar-label-font-weight'),
        );
        expect(await pseudoStyle(tab, '::before', 'content')).toBe('none');
      }
    });

    // D-TABSTATE: as the neutral button, a tab keeps its color on hover and when pressed, and sinks.
    test('keeps the color of a tab on hover and when pressed, and sinks it', async ({ page }) => {
      await openStory(page, 'molecules-tabbar--explore', theme);
      const { tabs, open } = tabBarParts(page);
      const closed = tabs.nth(1);
      const secondary = await token(page, 'color', '--cc-color-text-secondary');
      const brand = await token(page, 'color', '--cc-color-brand-primary-text');

      await closed.hover();
      expect(await style(closed, 'color')).toBe(secondary);
      expect(
        await whilePressed(page, closed, () =>
          Promise.all([style(closed, 'color'), style(closed, 'transform')]),
        ),
      ).toEqual([secondary, await sunk(page)]);
      await open.hover();
      expect(await style(open, 'color')).toBe(brand);
      expect(
        await whilePressed(page, open, () =>
          Promise.all([style(open, 'color'), style(open, 'transform')]),
        ),
      ).toEqual([brand, await sunk(page)]);
    });

    test('draws the focus ring of the theme on every tab', async ({ page }) => {
      await openStory(page, 'molecules-tabbar--focused', theme);
      const focused = tabBarParts(page).tabs.nth(1);
      const width =
        theme.contrast === 'more' ? '--cc-focus-width-contrast-more' : '--cc-focus-width';

      await expect(focused).toBeFocused();
      expect(await style(focused, 'outline-style')).toBe('solid');
      expect(await style(focused, 'outline-color')).toBe(
        await token(page, 'color', '--cc-color-focus-ring'),
      );
      expect(await style(focused, 'outline-width')).toBe(
        await token(page, 'outline-width', width, { 'outline-style': 'solid' }),
      );
      expect(await style(focused, 'outline-offset')).toBe(
        await token(page, 'outline-offset', '--cc-focus-offset'),
      );
    });

    // G2 § 0.2 and the board's `.dialog`, with D-OVERLAYBORDER, D-SMALLMEASURES, D-OVERLAYWIDTH and
    // D-OVERLAYMEASURES: a modal dialog on `surface.raised`, over the scrim.
    test('draws the dialog at its sizes, with the border of the overlays, over the scrim', async ({
      page,
    }) => {
      await openStory(page, 'molecules-dialog--serious', theme);
      const dialog = page.getByRole('alertdialog');
      const [cancel, confirm] = await dialog.getByRole('button').all();
      if (cancel === undefined || confirm === undefined) throw new Error('No options');
      const viewport = page.viewportSize();
      const width = Math.min(
        (viewport?.width ?? 0) - 2 * (await pxOf(page, '--cc-space-gutter')),
        await pxOf(page, '--cc-overlay-max-width'),
      );

      expect(await dialog.evaluate((node) => node.matches(':modal'))).toBe(true);
      expect(await style(dialog, 'background-color')).toBe(
        await token(page, 'background-color', '--cc-color-surface-raised'),
      );
      expect(await style(dialog, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-overlay-border'),
      );
      expect(await style(dialog, 'border-top-width')).toBe(
        await token(page, 'border-top-width', '--cc-overlay-border-width', {
          'border-top-style': 'solid',
        }),
      );
      expect(await style(dialog, 'border-top-left-radius')).toBe(
        await token(page, 'border-top-left-radius', '--cc-radius-card'),
      );
      expect(await style(dialog, 'padding-top')).toBe(
        await token(page, 'padding-top', '--cc-space-stack-lg'),
      );
      expect(await style(dialog, 'row-gap')).toBe(
        await token(page, 'row-gap', '--cc-space-stack-md'),
      );
      expect(await pseudoStyle(dialog, '::backdrop', 'background-color')).toBe(
        await token(page, 'background-color', '--cc-color-scrim-modal'),
      );
      // As wide as the page less `space.gutter` on each side, never wider than
      // `overlay.max-width`, and in the middle.
      const box = await boxOf(dialog);
      expect(box.width).toBeCloseTo(width);
      expect(box.x).toBeCloseTo(((viewport?.width ?? 0) - width) / 2);
      // The two options, of the same width, `space.stack-sm` apart and 52 px high.
      const [first, second] = [await boxOf(cancel), await boxOf(confirm)];
      expect(first.width).toBeCloseTo(second.width);
      expect(second.x - first.x - first.width).toBeCloseTo(await pxOf(page, '--cc-space-stack-sm'));
      expect(first.height).toBeGreaterThanOrEqual(await pxOf(page, '--cc-button-height-detail'));
      // The serious option takes no `size`: `button.serious-height` keeps it at the same 52 px.
      expect(second.height).toBeGreaterThanOrEqual(await pxOf(page, '--cc-button-height-detail'));
      expect(second.height).toBeCloseTo(first.height);
      expect(await style(dialog.getByRole('heading'), 'font-size')).toBe(
        await token(page, 'font-size', '--cc-typography-h2-font-size'),
      );
    });

    // G1 § 3.5 on the title, which takes the focus first when the dialog scrolls (G2 § 0.5).
    test('draws the focus ring of the theme on the title of a dialog that scrolls', async ({
      page,
    }) => {
      await openStory(page, 'molecules-dialog--compact', theme);
      const title = page.getByRole('alertdialog').getByRole('heading');
      const width =
        theme.contrast === 'more' ? '--cc-focus-width-contrast-more' : '--cc-focus-width';

      await expect(title).toBeFocused();
      expect(await style(title, 'outline-style')).toBe('solid');
      expect(await style(title, 'outline-color')).toBe(
        await token(page, 'color', '--cc-color-focus-ring'),
      );
      expect(await style(title, 'outline-width')).toBe(
        await token(page, 'outline-width', width, { 'outline-style': 'solid' }),
      );
    });

    // G2 § 0.2 and the board's `.sheetp` and `.handle`, with D-OVERLAYBORDER, D-SMALLMEASURES,
    // D-SAFEAREA, D-OVERLAYWIDTH, D-HEADERICON and D-OVERLAYMEASURES.
    test('draws the sheet at its sizes, at the bottom, with its handle and its close button', async ({
      page,
    }) => {
      await openStory(page, 'molecules-sheet--default', theme);
      const sheet = page.getByRole('dialog', { name: 'Reportar receta' });
      const { panel, handle, header, close } = sheetParts(sheet);
      const viewport = page.viewportSize();
      const width = Math.min(viewport?.width ?? 0, await pxOf(page, '--cc-overlay-max-width'));
      const box = await boxOf(panel);

      expect(await sheet.evaluate((node) => node.matches(':modal'))).toBe(true);
      // At the bottom of the page, as wide as the page up to `overlay.max-width`, in the middle.
      expect(box.y + box.height).toBeCloseTo(viewport?.height ?? 0);
      expect(box.width).toBeCloseTo(width);
      expect(box.x).toBeCloseTo(((viewport?.width ?? 0) - width) / 2);
      expect(await style(panel, 'background-color')).toBe(
        await token(page, 'background-color', '--cc-color-surface-raised'),
      );
      expect(await style(panel, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-overlay-border'),
      );
      expect(await style(panel, 'border-top-width')).toBe(
        await token(page, 'border-top-width', '--cc-overlay-border-width', {
          'border-top-style': 'solid',
        }),
      );
      const card = await token(page, 'border-top-left-radius', '--cc-radius-card');
      expect(await style(panel, 'border-top-left-radius')).toBe(card);
      expect(await style(panel, 'border-top-right-radius')).toBe(card);
      expect(await style(panel, 'border-bottom-left-radius')).toBe('0px');
      expect(await style(panel, 'padding-top')).toBe(
        await token(page, 'padding-top', '--cc-space-stack-sm'),
      );
      expect(await style(panel, 'padding-left')).toBe(
        await token(page, 'padding-left', '--cc-space-gutter'),
      );
      // `space.stack-lg` and the safe area, which is 0 on a desktop browser.
      expect(await style(panel, 'padding-bottom')).toBe(
        await token(page, 'padding-bottom', '--cc-space-stack-lg'),
      );
      expect(await style(panel, 'row-gap')).toBe(
        await token(page, 'row-gap', '--cc-space-stack-md'),
      );
      expect(await pseudoStyle(sheet, '::backdrop', 'background-color')).toBe(
        await token(page, 'background-color', '--cc-color-scrim-modal'),
      );
      // The handle, 40 × 5 in `border.strong`, round, with `space.stack-2xs` under it.
      expect(await boxOf(handle)).toMatchObject({
        width: await pxOf(page, '--cc-sheet-handle-width'),
        height: await pxOf(page, '--cc-sheet-handle-height'),
      });
      expect(await style(handle, 'background-color')).toBe(
        await token(page, 'background-color', '--cc-color-border-strong'),
      );
      expect(await style(handle, 'border-top-left-radius')).toBe(
        await token(page, 'border-top-left-radius', '--cc-radius-chip'),
      );
      const [handleBox, headerBox] = [await boxOf(handle), await boxOf(header)];
      expect(headerBox.y - handleBox.y - handleBox.height).toBeCloseTo(
        (await pxOf(page, '--cc-space-stack-2xs')) + (await pxOf(page, '--cc-space-stack-md')),
      );
      // The close button, 44 × 44 at least, in `text.primary`, with its icon at `icon.size.md`.
      const closeBox = await boxOf(close);
      const touch = await pxOf(page, '--cc-size-touch-min');
      expect(closeBox.width).toBeGreaterThanOrEqual(touch);
      expect(closeBox.height).toBeGreaterThanOrEqual(touch);
      expect(await style(close, 'color')).toBe(
        await token(page, 'color', '--cc-color-text-primary'),
      );
      const icon = await pxOf(page, '--cc-icon-size-md');
      expect(await boxOf(close.locator('svg'))).toMatchObject({ width: icon, height: icon });
      // «Enviar reporte», as wide as the content of the sheet: the panel less its padding and its
      // border, which Chromium draws at 1 px (D-BORDERS).
      const border = Number.parseFloat(await style(panel, 'border-left-width'));
      const send = await boxOf(sheet.getByRole('button', { name: 'Enviar reporte' }));
      expect(send.width).toBeCloseTo(
        width - 2 * (await pxOf(page, '--cc-space-gutter')) - 2 * border,
      );
      // «Cancelar» under it, as the board orders them, as wide, `space.stack-sm` below, and the
      // secondary of the serious surfaces: outline `border.strong`, text `text.primary` (G2 § 14).
      const cancel = sheet.getByRole('button', { name: 'Cancelar' });
      const cancelBox = await boxOf(cancel);
      expect(cancelBox.width).toBeCloseTo(send.width);
      expect(cancelBox.y - send.y - send.height).toBeCloseTo(
        await pxOf(page, '--cc-space-stack-sm'),
      );
      expect(await style(cancel, 'border-top-color')).toBe(
        await token(page, 'color', '--cc-color-border-strong'),
      );
      expect(await style(cancel, 'color')).toBe(
        await token(page, 'color', '--cc-color-text-primary'),
      );
    });

    // D-SHEETFOCUS: the sheet opens with the focus on its title, and the first Tab reaches «Cerrar».
    test('draws the focus ring of the theme on the title of the sheet, and then on «Cerrar»', async ({
      page,
    }) => {
      await openStory(page, 'molecules-sheet--default', theme);
      const sheet = page.getByRole('dialog');
      const { close } = sheetParts(sheet);
      const title = sheet.getByRole('heading');
      const width =
        theme.contrast === 'more' ? '--cc-focus-width-contrast-more' : '--cc-focus-width';
      const ring = await token(page, 'color', '--cc-color-focus-ring');
      const ringWidth = await token(page, 'outline-width', width, { 'outline-style': 'solid' });

      await expect(title).toBeFocused();
      expect(await style(title, 'outline-style')).toBe('solid');
      expect(await style(title, 'outline-color')).toBe(ring);
      expect(await style(title, 'outline-width')).toBe(ringWidth);
      await page.keyboard.press('Tab');
      await expect(close).toBeFocused();
      expect(await style(close, 'outline-style')).toBe('solid');
      expect(await style(close, 'outline-color')).toBe(ring);
      expect(await style(close, 'outline-width')).toBe(ringWidth);
    });

    // D-HEADERICONSTATE: as the neutral button, «Cerrar» keeps its color on hover and when
    // pressed, and sinks 1 px.
    test('keeps the color of «Cerrar» on hover and when pressed, and sinks it', async ({
      page,
    }) => {
      await openStory(page, 'molecules-sheet--default', theme);
      const { close } = sheetParts(page.getByRole('dialog'));
      const color = await token(page, 'color', '--cc-color-text-primary');
      const still = await style(close, 'background-color');

      await close.hover();
      expect([await style(close, 'color'), await style(close, 'background-color')]).toEqual([
        color,
        still,
      ]);
      expect(
        await whilePressed(page, close, () =>
          Promise.all([
            style(close, 'color'),
            style(close, 'background-color'),
            style(close, 'transform'),
          ]),
        ),
      ).toEqual([color, still, await sunk(page)]);
    });

    // G2 § 0.2 and the board's `.toast`, with D-TOASTBORDER, D-OVERLAYMEASURES, D-SMALLMEASURES,
    // D-OVERLAYWIDTH and D-TOASTPLACE.
    test('draws the toast in the colors of the serious button, with no border, at its sizes', async ({
      page,
    }) => {
      await openStory(page, 'molecules-toast--default', theme);
      const toast = toastOf(page);
      const [check, text] = [toast.locator('svg'), toast.locator('span')];
      const viewport = page.viewportSize();
      const box = await boxOf(toast);

      expect(await style(toast, 'background-color')).toBe(
        await token(page, 'background-color', '--cc-toast-background'),
      );
      expect(await style(toast, 'color')).toBe(await token(page, 'color', '--cc-toast-foreground'));
      expect(await style(toast, 'border-top-style')).toBe('none');
      expect(await style(toast, 'border-top-width')).toBe('0px');
      expect(await style(toast, 'border-top-left-radius')).toBe(
        await token(page, 'border-top-left-radius', '--cc-toast-radius'),
      );
      expect(await style(toast, 'padding-top')).toBe(
        await token(page, 'padding-top', '--cc-space-stack-md'),
      );
      expect(await style(toast, 'padding-left')).toBe(
        await token(page, 'padding-left', '--cc-space-stack-md'),
      );
      expect(await style(toast, 'font-size')).toBe(
        await token(page, 'font-size', '--cc-typography-body-sm-font-size'),
      );
      expect(await style(toast, 'font-weight')).toBe(
        await token(page, 'font-weight', '--cc-font-weight-semibold'),
      );
      // The check, the size of its text (D-ICONSIZE), `space.stack-sm` from it.
      const size = Number.parseFloat(await style(toast, 'font-size'));
      const [checkBox, textBox] = [await boxOf(check), await boxOf(text)];
      expect(checkBox).toMatchObject({ width: size, height: size });
      expect(textBox.x - checkBox.x - checkBox.width).toBeCloseTo(
        await pxOf(page, '--cc-space-stack-sm'),
      );
      // Never wider than `overlay.max-width`, in the middle, and `space.stack-lg` above the bottom
      // of the page, whose safe area is 0 on a desktop browser.
      expect(box.width).toBeCloseTo(await pxOf(page, '--cc-overlay-max-width'));
      expect(box.x).toBeCloseTo(((viewport?.width ?? 0) - box.width) / 2);
      expect((viewport?.height ?? 0) - box.y - box.height).toBeCloseTo(
        await pxOf(page, '--cc-space-stack-lg'),
      );
    });

    // D-TOASTPLACE: the page places it `space.stack-lg` above the tab bar.
    test('lets the page place the toast stack-lg above the tab bar', async ({ page }) => {
      await openStory(page, 'molecules-toast--above-the-tab-bar', theme);
      const [toast, bar] = [
        await boxOf(toastOf(page)),
        await boxOf(page.getByRole('navigation', { name: 'Principal' })),
      ];

      expect(bar.y - toast.y - toast.height).toBeCloseTo(await pxOf(page, '--cc-space-stack-lg'));
    });

    // G2 § 15, «Página de formulario» and «Medidas de la página» (D-FORMLAYOUT and D-FORMPAGE): on a
    // wide page, the column is `form.max-width` wide and in the middle; the lead, in `body` and
    // `text.secondary`, `space.stack-md` under the title; the groups, `space.stack-xl` apart; and
    // inside a group, `space.stack-lg` between what it holds, each as wide as the column.
    test('draws a form page in its column, with its lead and its groups at their spacing', async ({
      page,
    }) => {
      await openStory(page, 'templates-formpage--with-lead', theme);
      const { title, lead, column, groups } = formPageParts(page);
      const viewport = page.viewportSize();
      const box = await boxOf(column);
      const actions = await groups.nth(1).locator(':scope > *').all();

      expect(box.width).toBeCloseTo(await pxOf(page, '--cc-form-max-width'));
      expect(box.x).toBeCloseTo(((viewport?.width ?? 0) - box.width) / 2);
      expect(await style(lead, 'color')).toBe(
        await token(page, 'color', '--cc-color-text-secondary'),
      );
      expect(await style(lead, 'font-size')).toBe(
        await token(page, 'font-size', '--cc-typography-body-font-size'),
      );
      expect(await style(lead, 'line-height')).toBe(
        await token(page, 'line-height', '--cc-typography-body-line-height', {
          'font-size': 'var(--cc-typography-body-font-size)',
        }),
      );
      expect(await groups.count()).toBe(2);
      const xl = await pxOf(page, '--cc-space-stack-xl');
      expect(await gapsBetween([title, lead, groups.nth(0), groups.nth(1)])).toEqual([
        expect.closeTo(await pxOf(page, '--cc-space-stack-md')),
        expect.closeTo(xl),
        expect.closeTo(xl),
      ]);
      // The pledge, «Enviar reporte» and «Cancelar».
      expect(actions).toHaveLength(3);
      const lg = await pxOf(page, '--cc-space-stack-lg');
      expect(await gapsBetween(actions)).toEqual([expect.closeTo(lg), expect.closeTo(lg)]);
      for (const item of actions) expect((await boxOf(item)).width).toBeCloseTo(box.width);
    });
  });
}

// D-FORMLAYOUT on a narrow page, such as a phone of 320 px: the column leaves `space.gutter` on each
// side. With no lead, the first group comes `space.stack-xl` under the title. Theme does not matter.
test('keeps a form page space.gutter from each edge of a narrow page', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openStory(page, 'templates-formpage--without-lead', THEMES[0]);
  const { title, lead, column, groups } = formPageParts(page);
  const gutter = await pxOf(page, '--cc-space-gutter');
  const box = await boxOf(column);

  expect(box.width).toBeCloseTo(320 - 2 * gutter);
  expect(box.x).toBeCloseTo(gutter);
  await expect(lead).toHaveCount(0);
  expect(await gapsBetween([title, groups.nth(0)])).toEqual([
    expect.closeTo(await pxOf(page, '--cc-space-stack-xl')),
  ]);
});

// D-FORMLAYOUT: a group is each section of the settings (c10), so several of them stay
// `space.stack-xl` apart; one group alone holds its field and its button `space.stack-lg` apart.
// Theme does not matter.
test('sets the groups of a form page stack-xl apart, and what one group holds stack-lg', async ({
  page,
}) => {
  await openStory(page, 'templates-formpage--several-groups', THEMES[0]);
  const xl = await pxOf(page, '--cc-space-stack-xl');
  const sections = await formPageParts(page).groups.all();

  expect(sections).toHaveLength(3);
  expect(await gapsBetween(sections)).toEqual([expect.closeTo(xl), expect.closeTo(xl)]);

  await openStory(page, 'templates-formpage--one-group', THEMES[0]);
  const { groups } = formPageParts(page);
  const items = await groups.locator(':scope > *').all();

  expect(await groups.count()).toBe(1);
  expect(items).toHaveLength(2);
  expect(await gapsBetween(items)).toEqual([
    expect.closeTo(await pxOf(page, '--cc-space-stack-lg')),
  ]);
});

// D-TABCOMPACT and G2 § 12: in the compact mode, marked with `data-text-scale="compact"` on the
// root, the labels leave the sight and stay the names of the tabs; the icons of 24 and the
// indicator stay. Theme does not matter.
test('hides the labels of the tab bar from sight in the compact mode, and keeps their names', async ({
  page,
}) => {
  await openStory(page, 'molecules-tabbar--compact', THEMES[0]);
  await expect(page.locator('html')).toHaveAttribute('data-text-scale', 'compact');
  const { tabs, open, iconOf, labelOf } = tabBarParts(page);
  const iconSize = Number.parseFloat(await token(page, 'width', '--cc-icon-size-md'));

  expect(
    await Promise.all((await tabs.all()).map((tab) => tab.evaluate((node) => node.textContent))),
  ).toEqual(['Explorar', 'Buscar', 'Recetario', 'Perfil']);
  for (const name of ['Explorar', 'Buscar', 'Recetario', 'Perfil']) {
    await expect(page.getByRole('link', { name, exact: true })).toBeVisible();
  }
  for (const tab of await tabs.all()) {
    expect(await labelOf(tab).boundingBox()).toMatchObject({ width: 1, height: 1 });
    expect(await style(labelOf(tab), 'clip-path')).toBe('inset(50%)');
    expect(await iconOf(tab).boundingBox()).toMatchObject({ width: iconSize, height: iconSize });
  }
  expect(await pseudoStyle(open, '::before', 'width')).toBe(
    await token(page, 'width', '--cc-tabbar-indicator-width'),
  );
});

/** Doubles the size of the text of the page, as a person who sets the text at 200 % does. */
async function doubleTheText(page: Page): Promise<void> {
  await page.evaluate(() => {
    document.documentElement.style.fontSize = '200%';
  });
  expect(await page.evaluate(() => getComputedStyle(document.documentElement).fontSize)).toBe(
    '32px',
  );
}

// D-SWITCHCHECK (PO, 18/11/2026): the check of the switch is `switch.check-size`, 16 px, fixed like
// the rest of the switch, so with the text at 200 % it still fits the track, in the square at its
// start where the thumb is when off. Elsewhere D-CHECK still applies: the check of the checkbox,
// `icon.size.xs`, grows with the text. Theme does not matter.
test('keeps the check of the switch at 16 px with the text at 200 %, where the checkbox grows', async ({
  page,
}) => {
  await openStory(page, 'molecules-switch--on', THEMES[0]);
  await doubleTheText(page);
  const { track } = switchParts(page.getByRole('switch'));
  const check = track.locator('svg.lucide-check');
  const size = await switchSizes(page);
  const offset = (size.height - size.check) / 2;

  expect(size.check).toBe(16);
  expect(await check.boundingBox()).toMatchObject({ width: size.check, height: size.check });
  expect(await track.boundingBox()).toMatchObject({ width: size.width, height: size.height });
  expect(await offsetWithin(check, track)).toEqual({ x: offset, y: offset });
  expect(offset).toBeGreaterThan(0);

  await openStory(page, 'atoms-checkbox--checked', THEMES[0]);
  await doubleTheText(page);
  const growing = await page.getByRole('checkbox').locator('svg.lucide-check').boundingBox();
  expect(growing).toMatchObject({ width: 32, height: 32 });
});

// WAI-ARIA's radio group, with the real keys of Chromium: the Tab key stops once in the group, on
// the chosen option or on the first while there is none, and the arrows move and choose (G2 § 4).
// Theme does not matter.
test('lets a person answer the onboarding question with the keyboard alone', async ({ page }) => {
  await openStory(page, 'molecules-onboardingoptions--default', THEMES[0]);
  const [leisure, daily] = [
    page.getByRole('radio', { name: 'Cocino por gusto o de vez en cuando' }),
    page.getByRole('radio', { name: 'Cocino a diario o de forma profesional' }),
  ];

  await page.keyboard.press('Tab');
  await expect(leisure).toBeFocused();
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(0);

  await page.keyboard.press('ArrowDown');
  await expect(daily).toBeFocused();
  await expect(daily).toHaveAttribute('aria-checked', 'true');

  await page.keyboard.press('Shift+Tab');
  await expect(leisure).not.toBeFocused();
  await expect(daily).not.toBeFocused();
  await page.keyboard.press('Tab');
  await expect(daily).toBeFocused();

  await page.keyboard.press('ArrowDown');
  await expect(leisure).toBeFocused();
  await expect(leisure).toHaveAttribute('aria-checked', 'true');
  await expect(daily).toHaveAttribute('aria-checked', 'false');
});

// G2 § 14 (D-ACCSHEET): the native radios of `RadioGroup` behave as a radio group with the real keys
// of Chromium. The Tab key stops once, on the chosen one, the arrows move and choose, round the end,
// and Shift+Tab leaves the group. Theme does not matter.
test('lets a person choose in a radio group with the keyboard alone', async ({ page }) => {
  await openStory(page, 'molecules-radiogroup--default', THEMES[0]);
  const [system, normal, more] = ['Sistema', 'Normal', 'Más contraste'].map((name) =>
    page.getByRole('radio', { name }),
  );
  if (system === undefined || normal === undefined || more === undefined) throw new Error('3');

  await page.keyboard.press('Tab');
  await expect(system).toBeFocused();
  await expect(system).toBeChecked();

  await page.keyboard.press('ArrowDown');
  await expect(normal).toBeFocused();
  await expect(normal).toBeChecked();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await expect(system).toBeFocused();
  await expect(system).toBeChecked();
  await page.keyboard.press('ArrowUp');
  await expect(more).toBeChecked();

  await page.keyboard.press('Shift+Tab');
  await expect(more).not.toBeFocused();
  await page.keyboard.press('Tab');
  await expect(more).toBeFocused();
  await expect(page.getByRole('radio', { checked: true })).toHaveCount(1);
});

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

// D-PASSWORDEYE (PO, 3/12/2026) and G2 § 0.2, «Campo de texto»: the button with the eye inside a
// password field, 44 × 44 like a header icon button, at the end of the line and in the middle of
// its height, with the end padding of the field at `size.touch.min`, its width. Theme does not
// matter: the themes only change its colors, measured above.
test.describe('the button inside a password field', () => {
  const WRITTEN = 'caldo de pollo casero';

  test('is 44 × 44 inside the border, at the end of the line and in the middle of its height', async ({
    page,
  }) => {
    await openStory(page, 'molecules-textfield--password-hidden', THEMES[0]);
    const { field, button } = passwordParts(page);
    const touch = await pxOf(page, '--cc-size-touch-min');
    const icon = await pxOf(page, '--cc-icon-size-md');
    const box = await boxOf(field);
    const own = await boxOf(button);
    const border = await pxStyle(field, 'border-top-width');

    expect(own).toMatchObject({ width: touch, height: touch });
    expect(own.y).toBeGreaterThanOrEqual(box.y + border);
    expect(own.y + own.height).toBeLessThanOrEqual(box.y + box.height - border);
    expect(own.x + own.width).toBeLessThanOrEqual(box.x + box.width - border);
    // At the end, the border of a control from the edge, as the token says.
    expect(box.x + box.width - own.x - own.width).toBeCloseTo(
      await pxOf(page, '--cc-border-width-control'),
    );
    expect(own.y - box.y).toBeCloseTo((box.height - own.height) / 2);
    expect(await boxOf(button.locator('svg.lucide-eye'))).toMatchObject({
      width: icon,
      height: icon,
    });
    expect(await style(field, 'padding-right')).toBe(
      await token(page, 'padding-right', '--cc-size-touch-min'),
    );
    expect(await style(field, 'padding-left')).toBe(
      await token(page, 'padding-left', '--cc-space-stack-md'),
    );
  });

  // The text of an input is drawn in its content box, which ends where the end padding starts.
  // Chromium draws the border of 1.5 px as 1 px and keeps the button 1.5 px from the edge, the
  // token, so the button may reach that half pixel into the content box, never its icon.
  test('keeps what is typed clear of it, hidden or shown', async ({ page }) => {
    // On a phone of 320 px, where what is written is longer than the field.
    await page.setViewportSize({ width: 320, height: 640 });
    await openStory(page, 'molecules-textfield--password-hidden', THEMES[0]);
    const { field, button } = passwordParts(page);
    const rounded =
      (await pxOf(page, '--cc-border-width-control')) -
      (await pxStyle(field, 'border-right-width'));
    await field.fill(`${WRITTEN} ${WRITTEN} ${WRITTEN}`);

    for (const pressed of ['false', 'true']) {
      await expect(button).toHaveAttribute('aria-pressed', pressed);
      const box = await boxOf(field);
      const own = await boxOf(button);
      const textEnd =
        box.x +
        box.width -
        (await pxStyle(field, 'border-right-width')) -
        (await pxStyle(field, 'padding-right'));

      // It is longer than the field, so it reaches the end of the content box.
      expect(await field.evaluate((node) => node.scrollWidth > node.clientWidth)).toBe(true);
      expect(textEnd).toBeLessThanOrEqual(own.x + rounded);
      expect(textEnd).toBeLessThanOrEqual((await boxOf(button.locator('svg'))).x);
      if (pressed === 'false') await button.click();
    }
  });

  // D-EYEGROW (PO, 3/12/2026) and ACC-1: with the text at 200 %, the icon of `icon.size.md` is
  // 48 px, so the button grows with it, as a header icon button, and the end padding of the field
  // with the button, so that the icon stays in the button and what is written stays clear of both.
  test('grows with its icon with the text at 200 %, and the field leaves it the room', async ({
    page,
  }) => {
    await openStory(page, 'molecules-textfield--password-hidden', THEMES[0]);
    await doubleTheText(page);
    const { field, button } = passwordParts(page);
    const touch = await pxOf(page, '--cc-size-touch-min');
    const icon = await pxOf(page, '--cc-icon-size-md');
    const box = await boxOf(field);
    const own = await boxOf(button);
    const drawn = await boxOf(button.locator('svg'));
    const border = await pxStyle(field, 'border-right-width');
    const rounded = (await pxOf(page, '--cc-border-width-control')) - border;

    expect(icon).toBeGreaterThan(touch);
    expect(drawn).toMatchObject({ width: icon, height: icon });
    expect(own.width).toBeGreaterThanOrEqual(Math.max(touch, icon));
    expect(own.height).toBeGreaterThanOrEqual(Math.max(touch, icon));
    // The icon inside the button.
    expect(drawn.x).toBeGreaterThanOrEqual(own.x);
    expect(drawn.x + drawn.width).toBeLessThanOrEqual(own.x + own.width);
    expect(drawn.y).toBeGreaterThanOrEqual(own.y);
    expect(drawn.y + drawn.height).toBeLessThanOrEqual(own.y + own.height);
    // The button inside the border, and the end padding at least as wide as the button.
    expect(own.y).toBeGreaterThanOrEqual(box.y + border);
    expect(own.y + own.height).toBeLessThanOrEqual(box.y + box.height - border);
    expect(await pxStyle(field, 'padding-right')).toBeGreaterThanOrEqual(own.width);
    expect(
      box.x + box.width - border - (await pxStyle(field, 'padding-right')),
    ).toBeLessThanOrEqual(own.x + rounded);
  });

  test('shows what is written and hides it again, and keeps the focus on itself', async ({
    page,
  }) => {
    await openStory(page, 'molecules-textfield--password-hidden', THEMES[0]);
    const { field, button } = passwordParts(page);

    // It comes after the field, the next stop of the Tab key.
    await field.focus();
    await page.keyboard.press('Tab');
    await expect(button).toBeFocused();
    await expect(field).toHaveAttribute('type', 'password');

    await button.click();
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(field).toHaveAttribute('type', 'text');
    await expect(field).toHaveValue(WRITTEN);
    await expect(button.locator('svg.lucide-eye-off')).toHaveCount(1);

    await page.keyboard.press('Space');
    await expect(button).toBeFocused();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect(field).toHaveAttribute('type', 'password');
    await expect(field).toHaveValue(WRITTEN);
    await expect(button.locator('svg.lucide-eye')).toHaveCount(1);
  });
});

/** The text of what has the focus, or `the page` when nothing in it has. */
function focused(page: Page): Promise<string> {
  return page.evaluate(() => {
    const active = document.activeElement;
    return active === null || active === document.body ? 'the page' : active.textContent;
  });
}

// G2 § 0.2 and § 0.5, with D-OVERLAYCLOSE and D-OVERLAYMOTION: the focus in the dialog and back,
// the page behind it inert, Escape, the scrim and the motion. Theme does not matter.
test.describe('the dialog', () => {
  const OPENER = 'Bloquear a @pepe_fogones';

  /** Opens the story of 14c, closes the dialog that opens with it, and opens it with its button. */
  async function openWithItsButton(page: Page, motion: 'full' | 'reduce' = 'full') {
    await openStory(page, 'molecules-dialog--serious', THEMES[0], motion);
    const dialog = page.getByRole('alertdialog');
    await dialog.getByRole('button', { name: 'Cancelar' }).click();
    await expect(dialog).toBeHidden();
    await expectStill(page);
    const opener = page.getByRole('button', { name: OPENER });
    await opener.click();
    await expect(dialog).toBeVisible();
    return { dialog, opener };
  }

  test('keeps the focus in itself while open, with the page behind it inert', async ({ page }) => {
    const { dialog } = await openWithItsButton(page);
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();

    // Tab goes through the dialog and, from its end, to the browser and back to its start: never
    // to the page behind it.
    const visited: string[] = [];
    for (let press = 0; press < 6; press++) {
      await page.keyboard.press('Tab');
      visited.push(await focused(page));
    }
    expect(visited.filter((name) => name !== 'the page')).toEqual([
      'Bloquear',
      'Cancelar',
      'Bloquear',
      'Cancelar',
    ]);
    // The button behind it cannot even take the focus from a script.
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('#storybook-root > button')?.focus();
    });
    expect(await focused(page)).not.toBe(OPENER);
  });

  test('does what «Cancelar» does on Escape, and gives the focus back to its button', async ({
    page,
  }) => {
    const { dialog, opener } = await openWithItsButton(page);

    await page.keyboard.press('Escape');

    await expect(dialog).toBeHidden();
    await expect(opener).toBeFocused();
    // The page heard it and closed it: its button opens it again.
    await opener.click();
    await expect(dialog).toBeVisible();
  });

  // D-OVERLAYCLOSE: only the sheet closes from its scrim.
  test('stays open when the scrim is pressed', async ({ page }) => {
    const { dialog } = await openWithItsButton(page);

    await page.mouse.click(4, 4);
    await page.mouse.click(4, (page.viewportSize()?.height ?? 0) - 4);

    await expect(dialog).toBeVisible();
    expect(await dialog.evaluate((node) => node.matches(':modal'))).toBe(true);
  });

  // G2 § 0.5 and E09: when the content does not fit, the focus starts on the title, and the first
  // Tab reaches the option that changes nothing.
  test('gives the focus to its title when its content does not fit, and the first Tab to «Cancelar»', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 320, height: 320 });
    await openStory(page, 'molecules-dialog--serious', THEMES[0]);
    const dialog = page.getByRole('alertdialog');

    expect(await dialog.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true);
    await expect(dialog.getByRole('heading')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  });

  // G2 § 0.2 and D-SHEETTALL: with `e` ≥ 1.5, the dialog takes the height there is,
  // `space.stack-md` from the top and the bottom, and the focus starts on its title.
  test('takes all the height there is in the compact mode, and gives the focus to its title', async ({
    page,
  }) => {
    await openStory(page, 'molecules-dialog--compact', THEMES[0]);
    const dialog = page.getByRole('alertdialog');
    const margin = await pxOf(page, '--cc-space-stack-md');
    const box = await boxOf(dialog);

    expect(box.y).toBeCloseTo(margin);
    expect(box.height).toBeCloseTo((page.viewportSize()?.height ?? 0) - 2 * margin);
    await expect(dialog.getByRole('heading')).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(dialog.getByRole('button', { name: 'Cancelar' })).toBeFocused();
  });

  // D-OVERLAYMOTION: it fades and rises `distance.screen-enter` in `base`, and fades out in
  // `fast`, with the standard curve, and so does its scrim.
  test('fades in and rises in motion.duration.base, and fades out in fast', async ({ page }) => {
    await openWithItsButton(page);
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();
    await expectStill(page);
    await expectMotion(page, 'full');
    const [base, fast] = [
      await msOf(page, '--cc-motion-duration-base'),
      await msOf(page, '--cc-motion-duration-fast'),
    ];
    const easing = await token(page, 'transition-timing-function', '--cc-motion-easing-standard');
    const distance = await pxOf(page, '--cc-motion-distance-screen-enter');

    const entering = await transitionsAfterClick(page, '#storybook-root > button', 'dialog');
    expect(running(entering, 'opacity')).toEqual([
      { property: 'opacity', duration: base, easing, from: '0', to: '1' },
    ]);
    expect(running(entering, 'translate')).toEqual([
      {
        property: 'translate',
        duration: base,
        easing,
        from: `0px ${String(distance)}px`,
        to: '0px',
      },
    ]);
    await expectStill(page);
    const scrim = await transitionsAfterClick(page, 'dialog button', 'dialog', '::backdrop');
    expect(running(scrim, 'opacity')).toEqual([
      { property: 'opacity', duration: fast, easing, from: '1', to: '0' },
    ]);
    await expectStill(page);
    const scrimIn = await transitionsAfterClick(
      page,
      '#storybook-root > button',
      'dialog',
      '::backdrop',
    );
    expect(running(scrimIn, 'opacity')).toEqual([
      { property: 'opacity', duration: base, easing, from: '0', to: '1' },
    ]);
    await expectStill(page);
    const leaving = await transitionsAfterClick(page, 'dialog button', 'dialog');
    expect(running(leaving, 'opacity')).toEqual([
      { property: 'opacity', duration: fast, easing, from: '1', to: '0' },
    ]);
  });

  /**
   * The two options of an open dialog, the one that changes nothing first, and how the dialog
   * lays them out: stacked, at the width of its content, in that order and `space.stack-sm` apart.
   */
  async function expectStacked(page: Page) {
    const dialog = page.getByRole('alertdialog');
    const [first, second] = await dialog.getByRole('button').all();
    if (first === undefined || second === undefined) throw new Error('No options');
    const [box, top, bottom] = [await boxOf(dialog), await boxOf(first), await boxOf(second)];
    const inset =
      (await pxOf(page, '--cc-space-stack-lg')) +
      Number.parseFloat(await style(dialog, 'border-left-width'));

    expect(top.width).toBeCloseTo(box.width - 2 * inset);
    expect(bottom.width).toBeCloseTo(top.width);
    expect(bottom.x).toBeCloseTo(top.x);
    expect(bottom.y - top.y - top.height).toBeCloseTo(await pxOf(page, '--cc-space-stack-sm'));
    return { first, second };
  }

  /** How many lines the text of an element takes. */
  const linesOf = (element: Locator) =>
    element.evaluate((node) => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size;
    });

  // D-DIALOGSTACK (PO, 19/11/2026): with `stacked`, as 15d draws it.
  test('stacks its options at full, equal width with stacked, the one that changes nothing on top', async ({
    page,
  }) => {
    await openStory(page, 'molecules-dialog--stacked', THEMES[0]);

    const { first, second } = await expectStacked(page);
    await expect(first).toHaveText('Mantener Premium');
    await expect(second).toHaveText('Cancelar en App Store');
    for (const option of [first, second]) {
      expect((await boxOf(option)).height).toBeGreaterThanOrEqual(
        await pxOf(page, '--cc-button-height-detail'),
      );
    }
  });

  // D-DIALOGSTACK: always stacked in the compact mode, so that no label breaks inside half a
  // button: on a phone of 320 px with the text at 200 %, «Cancelar» and «Bloquear» of 14c each
  // keep one line, and the longer labels of 15d get the whole width, with nothing out of the page.
  test('stacks its options in the compact mode at 320 px, at the whole width', async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 640 });
    await openStory(page, 'molecules-dialog--compact', THEMES[0]);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });

    const { first, second } = await expectStacked(page);
    expect(await linesOf(first)).toBe(1);
    expect(await linesOf(second)).toBe(1);

    await openStory(page, 'molecules-dialog--stacked', THEMES[0]);
    await page.evaluate(() => {
      document.documentElement.dataset.textScale = 'compact';
      document.documentElement.style.fontSize = '200%';
    });
    await expectStacked(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
      320,
    );
  });

  // Reduced motion: `base` is a fade of 150 ms, the distance 0 and `fast` 0, as the tokens give.
  test('only fades in, in 150 ms, and leaves at once with reduced motion', async ({ page }) => {
    await openWithItsButton(page, 'reduce');
    await page.getByRole('alertdialog').getByRole('button', { name: 'Cancelar' }).click();
    await expectStill(page);
    await expectMotion(page, 'reduce');
    const fade = await msOf(page, '--cc-motion-duration-base');

    const entering = await transitionsAfterClick(page, '#storybook-root > button', 'dialog');
    expect(fade).toBe(150);
    expect(running(entering, 'opacity').map(({ duration }) => duration)).toEqual([fade]);
    expect(running(entering, 'translate')).toEqual([]);
    await expectStill(page);
    expect(await transitionsAfterClick(page, 'dialog button', 'dialog')).toEqual([]);
    await expect(page.getByRole('alertdialog')).toBeHidden();
  });
});

// G2 § 0.2 and § 0.5, with D-OVERLAYCLOSE, D-SHEETSWIPE, D-SWIPEVELOCITY, D-SHEETTALL and
// D-OVERLAYMOTION: the focus, Escape, the scrim, the drag and the motion of the sheet. Theme does
// not matter.
test.describe('the sheet', () => {
  const OPENER = 'Reportar receta';

  /** Opens the story of 14b, closes the sheet that opens with it, and opens it with its button. */
  async function openWithItsButton(page: Page, motion: 'full' | 'reduce' = 'full') {
    await openStory(page, 'molecules-sheet--default', THEMES[0], motion);
    const sheet = page.getByRole('dialog', { name: OPENER });
    await sheetParts(sheet).close.click();
    await expect(sheet).toBeHidden();
    await expectStill(page);
    const opener = page.getByRole('button', { name: OPENER });
    await opener.click();
    await expect(sheet).toBeVisible();
    await expectStill(page);
    return { sheet, opener, ...sheetParts(sheet) };
  }

  /** Where the panel ends: at the bottom of the page when the sheet rests. */
  async function bottomOf(panel: Locator): Promise<number> {
    const box = await boxOf(panel);
    return box.y + box.height;
  }

  /**
   * Takes `from` by its middle, as a mouse does, and moves it down by `steps` of px, waiting `wait`
   * ms between them, then lets go. Without waiting, Chromium sends the moves within a few ms of each
   * other: a flick far faster than `motion.velocity.dismiss`.
   */
  async function dragDown(page: Page, from: Locator, steps: readonly number[], wait: number) {
    const box = await boxOf(from);
    const x = box.x + box.width / 2;
    let y = box.y + box.height / 2;
    await page.mouse.move(x, y);
    await page.mouse.down();
    for (const step of steps) {
      y += step;
      await page.mouse.move(x, y);
      if (wait > 0) await page.waitForTimeout(wait);
    }
    await page.mouse.up();
  }

  /**
   * Sends a drag to the element `selector` as Chromium sends it to a finger, from its middle and
   * down by each step of `moves` (px down, and ms from the start), letting go at the last one: the
   * times are written in the events, so the speed of the flick is the one asked.
   */
  async function flick(
    page: Page,
    selector: string,
    moves: readonly (readonly [number, number])[],
  ) {
    await page.evaluate(
      ([target, steps]) => {
        const element = document.querySelector(target);
        if (!(element instanceof HTMLElement)) throw new Error(`No ${target}`);
        const box = element.getBoundingClientRect();
        const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
        const start = performance.now();
        const send = (type: string, down: number, after: number) => {
          const event = new PointerEvent(type, {
            bubbles: true,
            cancelable: true,
            clientX: x,
            clientY: y + down,
            pointerId: 1,
            pointerType: 'touch',
            isPrimary: true,
            button: 0,
          });
          Object.defineProperty(event, 'timeStamp', { value: start + after });
          element.dispatchEvent(event);
        };
        send('pointerdown', 0, 0);
        for (const [down, after] of steps) send('pointermove', down, after);
        const [down, after] = steps.at(-1) ?? [0, 0];
        send('pointerup', down, after);
      },
      [selector, moves] as const,
    );
  }

  test('keeps the focus in itself while open, and gives it back to its button on Escape', async ({
    page,
  }) => {
    const { sheet, opener } = await openWithItsButton(page);
    // D-SHEETFOCUS: on its title, also when it opens with its button.
    await expect(sheet.getByRole('heading')).toBeFocused();

    const visited: string[] = [];
    for (let press = 0; press < 8; press++) {
      await page.keyboard.press('Tab');
      visited.push(
        await page.evaluate(() => {
          const active = document.activeElement;
          if (active === null || active === document.body) return 'the page';
          return active.closest('dialog') === null ? 'behind' : 'inside';
        }),
      );
    }
    expect(visited).not.toContain('behind');
    expect(visited).toContain('inside');

    await page.keyboard.press('Escape');
    await expect(sheet).toBeHidden();
    await expect(opener).toBeFocused();
    // The page heard it and closed it: its button opens it again.
    await opener.click();
    await expect(sheet).toBeVisible();
  });

  // G2 § 14: «Cancelar» of 14b, the neutral secondary, changes nothing either.
  test('closes with «Cancelar», and gives the focus back to its button', async ({ page }) => {
    const { sheet, opener } = await openWithItsButton(page);

    await sheet.getByRole('button', { name: 'Cancelar' }).click();

    await expect(sheet).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test('closes when the scrim is pressed, but not when the sheet is', async ({ page }) => {
    const { sheet, panel, opener } = await openWithItsButton(page);

    await sheet.getByText('Cuéntanos qué pasa.', { exact: false }).click();
    await expect(sheet).toBeVisible();
    const box = await boxOf(panel);
    await page.mouse.click(4, box.y / 2);

    await expect(sheet).toBeHidden();
    await expect(opener).toBeFocused();
  });

  // D-SHEETSWIPE: more than a third of its height down, however slowly.
  test('follows a drag from its handle, and closes when let go past a third of its height', async ({
    page,
  }) => {
    const { sheet, panel, handle } = await openWithItsButton(page);
    const rest = await bottomOf(panel);
    const third = (await boxOf(sheet)).height / 3;
    const step = 20;
    const steps = Array.from({ length: Math.ceil(third / step) + 1 }, () => step);

    const box = await boxOf(handle);
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 30);
    await page.waitForTimeout(100);
    expect(await bottomOf(panel)).toBeCloseTo(rest + 30);
    await page.mouse.up();
    await expectStill(page);
    expect(await bottomOf(panel)).toBeCloseTo(rest);

    // 0.2 px/ms: slow, but past a third.
    await dragDown(page, handle, steps, 100);

    await expect(sheet).toBeHidden();
  });

  // D-SWIPEVELOCITY: a flick down at `motion.velocity.dismiss` or faster, however short. Its speed
  // must not depend on how fast the test runs, so the page receives the pointer events of a flick
  // with their times written in them, as Chromium sends them.
  test('closes when flicked down from its header at motion.velocity.dismiss, however short', async ({
    page,
  }) => {
    const { sheet } = await openWithItsButton(page);
    expect(await numberOf(page, '--cc-motion-velocity-dismiss')).toBe(0.5);

    // 20 px down, the last 10 in 20 ms: 0.5 px/ms, far from a third of the sheet.
    await flick(page, 'dialog h2', [
      [10, 20],
      [20, 40],
    ]);

    await expect(sheet).toBeHidden();
  });

  test('goes back when flicked down just slower than motion.velocity.dismiss', async ({ page }) => {
    const { sheet } = await openWithItsButton(page);

    // The last 10 px in 21 ms: 0.48 px/ms.
    await flick(page, 'dialog h2', [
      [10, 20],
      [20, 41],
    ]);

    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute('data-drag', 'settling');
  });

  // D-SHEETSWIPE: short and slow, it goes back in `motion.duration.fast`.
  test('goes back in motion.duration.fast after a short, slow drag', async ({ page }) => {
    const { sheet, panel, handle } = await openWithItsButton(page);
    const rest = await bottomOf(panel);

    // 10 px every 100 ms: 0.1 px/ms, under `motion.velocity.dismiss`.
    await dragDown(page, handle, [10, 10, 10], 100);

    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute('data-drag', 'settling');
    expect(await style(sheet, 'transition-duration')).toBe(
      await token(page, 'transition-duration', '--cc-motion-duration-fast'),
    );
    await expectStill(page);
    expect(await bottomOf(panel)).toBeCloseTo(rest);
  });

  test('does not move when its content is dragged', async ({ page }) => {
    const { sheet, panel } = await openWithItsButton(page);
    const rest = await bottomOf(panel);

    await dragDown(page, sheet.getByText('Cuéntanos qué pasa.', { exact: false }), [60, 60], 0);

    await expect(sheet).toBeVisible();
    expect(await sheet.getAttribute('data-drag')).toBeNull();
    expect(await bottomOf(panel)).toBeCloseTo(rest);
  });

  // D-SHEETTALL: with `e` ≥ 1.5 it follows the rule of the dialog.
  test('gives the focus to its title in the compact mode, and reaches at most stack-md from the top', async ({
    page,
  }) => {
    // A phone held up, with the text at 200 %, as `e` = 2: the content does not fit.
    await page.setViewportSize({ width: 360, height: 640 });
    await openStory(page, 'molecules-sheet--compact', THEMES[0]);
    await page.evaluate(() => {
      document.documentElement.style.fontSize = '200%';
    });
    const sheet = page.getByRole('dialog');
    const { panel } = sheetParts(sheet);

    await expect(sheet.getByRole('heading')).toBeFocused();
    expect((await boxOf(panel)).y).toBeCloseTo(await pxOf(page, '--cc-space-stack-md'));
    expect(await panel.evaluate((node) => node.scrollHeight > node.clientHeight)).toBe(true);
    await page.keyboard.press('Tab');
    await expect(sheetParts(sheet).close).toBeFocused();
  });

  // D-OVERLAYMOTION: up from below in `slow`, down in `base`, with the standard curve, and its
  // scrim with it.
  test('comes up in motion.duration.slow and goes down in base', async ({ page }) => {
    await openWithItsButton(page);
    await page.getByRole('button', { name: 'Cerrar' }).click();
    await expectStill(page);
    await expectMotion(page, 'full');
    const [slow, base] = [
      await msOf(page, '--cc-motion-duration-slow'),
      await msOf(page, '--cc-motion-duration-base'),
    ];
    const easing = await token(page, 'transition-timing-function', '--cc-motion-easing-standard');

    const entering = await transitionsAfterClick(page, '#storybook-root > button', 'dialog');
    expect(running(entering, 'translate')).toEqual([
      { property: 'translate', duration: slow, easing, from: '0px 100%', to: '0px' },
    ]);
    expect(running(entering, 'opacity')).toEqual([]);
    await expectStill(page);
    const scrim = await transitionsAfterClick(
      page,
      'dialog button[type="button"]',
      'dialog',
      '::backdrop',
    );
    expect(running(scrim, 'opacity')).toEqual([
      { property: 'opacity', duration: base, easing, from: '1', to: '0' },
    ]);
    await expectStill(page);
    await page.getByRole('button', { name: OPENER }).click();
    await expectStill(page);
    const leaving = await transitionsAfterClick(page, 'dialog button[type="button"]', 'dialog');
    expect(running(leaving, 'translate')).toEqual([
      { property: 'translate', duration: base, easing, from: '0px', to: '0px 100%' },
    ]);
  });

  // Reduced motion: it does not slide; it comes in at once and fades out in 150 ms.
  test('comes in at once and only fades out with reduced motion', async ({ page }) => {
    await openWithItsButton(page, 'reduce');
    await page.getByRole('button', { name: 'Cerrar' }).click();
    await expectStill(page);
    await expectMotion(page, 'reduce');

    expect(await transitionsAfterClick(page, '#storybook-root > button', 'dialog')).toEqual([]);
    await expect(page.getByRole('dialog')).toBeVisible();
    const leaving = await transitionsAfterClick(page, 'dialog button[type="button"]', 'dialog');
    expect(running(leaving, 'translate')).toEqual([]);
    expect(running(leaving, 'opacity').map(({ duration }) => duration)).toEqual([150]);
  });
});

// G2 § 0.2 and § 0.5, with D-TOASTTIME, D-TOASTANDROID and D-OVERLAYMOTION: the time of the toast,
// its pause under the pointer, a new toast in the same region, no focus and the motion. The clock
// of the page is Playwright's, so 6 s pass when the test says. Theme does not matter.
test.describe('the toast', () => {
  const BLOCK = 'Bloquear a @pepe_fogones';

  /** Opens the story with the clock of the page in the test's hands, still running. */
  async function openWithItsClock(page: Page, motion: 'full' | 'reduce' = 'full') {
    await page.clock.install();
    await openStory(page, 'molecules-toast--default', THEMES[0], motion);
  }

  /** Stops the clock of the page, so that only `runFor` moves it. */
  async function stopTheClock(page: Page): Promise<void> {
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  }

  test('leaves exactly motion.duration.toast-min after it comes', async ({ page }) => {
    await openWithItsClock(page);
    const lasts = await msOf(page, '--cc-motion-duration-toast-min');
    await stopTheClock(page);

    await page.getByRole('button', { name: BLOCK }).click();
    const toast = toastOf(page);
    await expect(toast).toHaveText('Has bloqueado a @pepe_fogones');
    await page.clock.runFor(lasts - 1);
    await expect(toast).not.toHaveAttribute('hidden');
    await page.clock.runFor(1);

    await expect(toast).toHaveAttribute('hidden', '');
    await expect(toast).toBeHidden();
    expect(lasts).toBe(6000);
  });

  // D-TOASTTIME: the pointer over it stops the time, and leaving starts the 6 s again.
  test('stops while the pointer is over it, and starts its 6 s again when it leaves', async ({
    page,
  }) => {
    await openWithItsClock(page);
    const lasts = await msOf(page, '--cc-motion-duration-toast-min');
    await stopTheClock(page);
    await page.getByRole('button', { name: BLOCK }).click();
    const toast = toastOf(page);
    await page.clock.runFor(lasts - 1000);

    await toast.hover();
    await page.clock.runFor(lasts * 3);
    await expect(toast).not.toHaveAttribute('hidden');
    await page.mouse.move(1, 1);
    await page.clock.runFor(lasts - 1);
    await expect(toast).not.toHaveAttribute('hidden');
    await page.clock.runFor(1);

    await expect(toast).toHaveAttribute('hidden', '');
  });

  // D-TOASTTIME: a new toast takes the place of the one shown, in the same region, for its own 6 s.
  test('lets a new toast replace the one shown, in the same live region', async ({ page }) => {
    await openWithItsClock(page);
    const lasts = await msOf(page, '--cc-motion-duration-toast-min');
    await page.evaluate(() => {
      document.querySelector('[role="status"]')?.setAttribute('data-first', '');
    });
    await stopTheClock(page);
    await page.getByRole('button', { name: BLOCK }).click();
    await page.clock.runFor(lasts - 1000);

    await page.getByRole('button', { name: 'Desbloquear' }).click();

    const region = page.getByRole('status');
    await expect(region).toHaveCount(1);
    await expect(region).toHaveAttribute('data-first', '');
    await expect(region).toHaveText('Has desbloqueado a @pepe_fogones');
    await expect(toastOf(page)).toHaveCount(1);
    await page.clock.runFor(lasts - 1);
    await expect(toastOf(page)).not.toHaveAttribute('hidden');
    await page.clock.runFor(1);
    await expect(toastOf(page)).toHaveAttribute('hidden', '');
  });

  // D-TOASTTIME: no close button, and nothing in it takes the focus.
  test('takes no focus: the Tab key goes past it', async ({ page }) => {
    await openStory(page, 'molecules-toast--default', THEMES[0]);

    for (let press = 0; press < 4; press++) {
      await page.keyboard.press('Tab');
      expect(
        await page.evaluate(() => document.activeElement?.closest('[role="status"]') ?? null),
      ).toBeNull();
    }
    expect(await toastOf(page).locator('button, a, input, [tabindex]').count()).toBe(0);
  });

  // D-OVERLAYMOTION: it fades and rises `distance.screen-enter` in `base`, and fades out in `fast`.
  test('fades in and rises in motion.duration.base, and fades out in fast', async ({ page }) => {
    await openWithItsClock(page);
    await expectMotion(page, 'full');
    const [base, fast, lasts] = [
      await msOf(page, '--cc-motion-duration-base'),
      await msOf(page, '--cc-motion-duration-fast'),
      await msOf(page, '--cc-motion-duration-toast-min'),
    ];
    const easing = await token(page, 'transition-timing-function', '--cc-motion-easing-standard');
    const distance = await pxOf(page, '--cc-motion-distance-screen-enter');

    const entering = await transitionsAfterClick(page, '#storybook-root button', '[role="status"]');

    expect(running(entering, 'opacity')).toEqual([
      { property: 'opacity', duration: base, easing, from: '0', to: '1' },
    ]);
    expect(running(entering, 'translate')).toEqual([
      {
        property: 'translate',
        duration: base,
        easing,
        from: `0px ${String(distance)}px`,
        to: '0px',
      },
    ]);
    await expectStill(page);
    await stopTheClock(page);
    await page.clock.runFor(lasts);
    const toast = toastOf(page);
    await expect(toast).toHaveAttribute('hidden', '');
    expect(await style(toast, 'transition-duration')).toBe(
      await token(page, 'transition-duration', '--cc-motion-duration-fast'),
    );
    expect(fast).toBe(200);
    await expect(toast).toBeHidden();
  });

  // Reduced motion: `base` is a fade of 150 ms, the distance 0 and `fast` 0, as the tokens give.
  test('only fades in, in 150 ms, and leaves at once with reduced motion', async ({ page }) => {
    await openWithItsClock(page, 'reduce');
    await expectMotion(page, 'reduce');
    const lasts = await msOf(page, '--cc-motion-duration-toast-min');

    const entering = await transitionsAfterClick(page, '#storybook-root button', '[role="status"]');

    expect(running(entering, 'opacity').map(({ duration }) => duration)).toEqual([150]);
    expect(running(entering, 'translate')).toEqual([]);
    await expectStill(page);
    await stopTheClock(page);
    await page.clock.runFor(lasts);
    await expect(toastOf(page)).toHaveAttribute('hidden', '');
    expect(await style(toastOf(page), 'display')).toBe('none');
  });
});

// D-EXPLORETABS: the alias of whose collection it is can be 24 characters with no space.
test('keeps a long alias of a collection in the page at 320 px, with the text at 200 %', async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openStory(page, 'features-home--collections', THEMES[0]);
  await page.evaluate(() => {
    document.documentElement.dataset.textScale = 'compact';
    document.documentElement.style.fontSize = '200%';
  });

  await expect(page.getByText('@lamesadelosdomingosfelix')).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});

// D-COLLECTIONPHOTO: nothing moves when a photo fails, because the plates take the same place.
test('gives the photo of a collection and the plates the same place, and none to them in compact', async ({
  page,
}) => {
  await openStory(page, 'features-home--collections', THEMES[0]);
  const rows = page.getByRole('listitem').getByRole('link');
  const photo = rows.first().locator('img');
  const plates = rows.last().locator('img');
  expect(await plates.getAttribute('src')).not.toBe(await photo.getAttribute('src'));

  expect(await photo.locator('..').boundingBox()).toMatchObject({ width: 72, height: 80 });
  expect(await photo.boundingBox()).toMatchObject({ width: 72, height: 72 });
  expect(await plates.boundingBox()).toMatchObject({ width: 72, height: 80 });
  expect(await style(photo, 'border-top-width')).toBe('1px');

  await page.evaluate(() => {
    document.documentElement.dataset.textScale = 'compact';
  });
  await expect(photo).toBeHidden();
  await expect(plates).toBeHidden();
});

// T7i: two recipes in each row, and with very large text one, with a photo that leaves room for more.
test('shows the recipes to choose from in two columns, and in one in compact', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  await openStory(page, 'features-collectionform--choosing-photo', THEMES[0]);
  await expectStill(page);
  const covers = page.getByRole('dialog').getByRole('listitem').getByRole('button');
  const photo = covers.first().locator('img');
  const topOf = async (index: number) => (await covers.nth(index).boundingBox())?.y;
  const { width = 0, height = 1 } = (await photo.boundingBox()) ?? {};
  expect(width).toBeCloseTo(height, 0);
  await expect(covers.first()).toBeFocused();
  expect(await topOf(1)).toBe(await topOf(0));

  await page.evaluate(() => {
    document.documentElement.dataset.textScale = 'compact';
    document.documentElement.style.fontSize = '200%';
  });
  expect(await photo.boundingBox()).toMatchObject({ width: 120, height: 120 });
  expect(await topOf(1)).toBeGreaterThan((await topOf(0)) ?? 0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
});
