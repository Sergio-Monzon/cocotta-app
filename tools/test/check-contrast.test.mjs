import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  checkComponentContrast,
  CHOICE_PAIRS,
  colorOf,
  CONTROL_PAIRS,
  isHighContrast,
  over,
  OVERLAY_PAIRS,
  PAIRS,
  readThemes,
  STATE_PAIRS,
  TOAST_PAIRS,
  THEMES,
} from '../check-contrast.mjs';
import { contrastLine, ratio } from '../contrast/contrast.mjs';

describe('ratio', () => {
  it('gives the WCAG ratio, whatever the order of the two colors', () => {
    expect(ratio('#000000', '#FFFFFF')).toBe(21);
    expect(ratio('#FFFFFF', '#000000')).toBe(21);
    expect(ratio('#FBF6EF', '#FBF6EF')).toBe(1);
  });

  it('reads the short form and either case', () => {
    expect(ratio('#fff', '#000')).toBe(21);
  });

  it('refuses what is not a hexadecimal color, instead of guessing', () => {
    expect(() => ratio('tomato', '#FFFFFF')).toThrow('Colour not supported');
  });
});

describe('contrastLine', () => {
  // The example in the header of the vault tool, which its own check compares with every contrast
  // line written in the brand notes.
  it('prints the line of the vault tool, with the simulated color deficiencies', () => {
    expect(contrastLine('#66564B', '#F2E9DD')).toBe(
      '#66564B on #F2E9DD: 5.83:1 | text AA PASS | large/icon AA(3:1) PASS | AAA(7:1) FAIL | ' +
        'deutan #5E5A4B/#EFEBDD 5.76:1 | protan 5.95:1',
    );
  });
});

describe('G1 · T-7, the card without a photo', () => {
  // `G1_Fundamentos.md` § 7.7 and the alias rule, § 5: the caption on the placeholder reaches 13:1
  // in every theme (measured: 13.07, 13.99, 15.94 and, for the dark theme at 7:1, 17.17).
  it('keeps the caption at 13:1 or more on the placeholder, in the four themes', () => {
    const ratios = Object.entries(readThemes()).map(([theme, resolve]) => [
      theme,
      ratio(resolve('color.photo.caption-on-placeholder'), resolve('color.photo.placeholder')),
    ]);

    expect(ratios.filter(([, value]) => !(value >= 13))).toEqual([]);
    expect(ratios).toHaveLength(4);
  });
});

// D-NOPHOTO: the author of a recipe without a photo is read over the cloth of its plate, also where the scrim is thinnest of all the places where the text may start (G1 § 7.2).
describe('the author over the cloth of an empty plate', () => {
  const drawings = join(
    import.meta.dirname,
    '../../apps/web/src/shared/ui/atoms/recipe-photo/drawings',
  );
  const colors = readdirSync(drawings)
    .filter((file) => file.startsWith('cloth-'))
    .flatMap((file) => readFileSync(join(drawings, file), 'utf8').match(/#[0-9A-F]{6}/g));

  it('reaches 7:1 on every color in the themes that ask for it, and 4.5:1 in the others', () => {
    const below = Object.entries(readThemes()).flatMap(([theme, resolve]) => {
      const start = resolve('photo.scrim.start');
      const depth =
        (resolve('photo.caption.guard-top-min') - start) / (resolve('photo.scrim.full') - start);
      const scrim = resolve('color.scrim.photo');
      const alpha = Math.floor(Number.parseInt(scrim.slice(7), 16) * depth);
      const veil = scrim.slice(0, 7) + alpha.toString(16).padStart(2, '0');
      return colors
        .map((color) => ratio(resolve('color.photo.caption-on-photo'), over(veil, color)))
        .filter((value) => !(value >= (isHighContrast(theme) ? 7 : 4.5)))
        .map((value) => [theme, value]);
    });

    expect(colors).toHaveLength(6);
    expect(below).toEqual([]);
  });
});

/** Four themes that answer with the same colors, so that only the thresholds tell them apart. */
function themesOf(colors) {
  const resolve = (key) => colors[key];
  return { light: resolve, dark: resolve, highContrast: resolve, darkHighContrast: resolve };
}

const SAME_EVERYWHERE = themesOf({
  'color.surface.default': '#FFFFFF',
  // 4.54:1 on white: enough for text at 4.5:1, not at 7:1.
  'color.text.secondary': '#767676',
  'color.text.primary': '#000000',
});

describe('isHighContrast', () => {
  it('knows the 7:1 themes from the list of themes, not from the end of their name', () => {
    expect(Object.keys(THEMES).filter(isHighContrast)).toEqual([
      'highContrast',
      'darkHighContrast',
    ]);
    // A theme added with a name that only ends like theirs would get the wrong thresholds.
    expect(isHighContrast('notHighContrast')).toBe(false);
  });
});

/** The three surfaces where G1 measures the border of a component. */
const SURFACES = ['color.surface.default', 'color.surface.alt', 'color.surface.raised'];

/** The lowest ratio of some pairs in each theme, as G2 writes it, with two decimals. */
function lowest(pairs) {
  return Object.fromEntries(
    Object.entries(readThemes()).map(([theme, resolve]) => [
      theme,
      Math.min(
        ...pairs.map(([, fg, bg]) => ratio(colorOf(resolve, fg), colorOf(resolve, bg))),
      ).toFixed(2),
    ]),
  );
}

describe('checkComponentContrast', () => {
  it('passes the 22 pairs of G2 in the four themes, read from the tokens of the repository', () => {
    const report = checkComponentContrast(readThemes(), { pairs: PAIRS });

    expect(PAIRS).toHaveLength(22);
    expect(report).toMatchObject({ passed: 88, total: 88, failures: 0 });
  });

  // D-HOVER and D-LINKSTATE (PO, 15/11/2026): the text of the secondary button and of links takes
  // the brand's hover and pressed colors, on the three surfaces where G1 measures links.
  it('passes the hover and pressed text of the secondary button and of links, in the four themes', () => {
    const report = checkComponentContrast(readThemes(), { pairs: STATE_PAIRS });

    expect(
      STATE_PAIRS.map(([, foreground, background, kind]) => [foreground, background, kind]),
    ).toEqual(
      ['color.brand.primary-hover', 'color.brand.primary-pressed'].flatMap((foreground) =>
        ['color.surface.default', 'color.surface.alt', 'color.surface.raised'].map((background) => [
          foreground,
          background,
          'text',
        ]),
      ),
    );
    expect(report).toMatchObject({ passed: 24, total: 24, failures: 0 });
  });

  // The PO's decisions on the form controls (17/11/2026): D-SWITCHOFF, D-STATETOKENS, D-FIELDERROR
  // and D-INACTIVE. Shapes at 3:1, and at 4.5:1 in the 7:1 themes; the inactive text, as text.
  describe('the form controls', () => {
    /** The lowest ratio of some pairs in any theme. */
    const lowestAnywhere = (pairs) => Math.min(...Object.values(lowest(pairs)).map(Number));

    const byForeground = (...foregrounds) =>
      CONTROL_PAIRS.filter(([, foreground]) => foregrounds.includes(foreground));

    it('checks the off switch, the border of a control on hover and pressed, a field in error and an inactive control', () => {
      expect(
        CONTROL_PAIRS.map(([, foreground, background, kind]) => [foreground, background, kind]),
      ).toEqual([
        // The off switch: the inset border of its track, and its thumb, against the track.
        ['color.border.strong', 'color.surface.alt', 'ui'],
        ['color.text.secondary', 'color.surface.alt', 'ui'],
        ...[
          'color.control.border-hover',
          'color.control.border-pressed',
          'color.status.error.border',
        ].flatMap((foreground) => SURFACES.map((background) => [foreground, background, 'ui'])),
        // The text of every focusable inactive control, the button's and the field's, as text.
        ['color.text.secondary', 'color.surface.alt', 'text'],
      ]);
    });

    it('passes them all in the four themes', () => {
      const report = checkComponentContrast(readThemes(), { pairs: CONTROL_PAIRS });

      expect(report).toMatchObject({ passed: 48, total: 48, failures: 0 });
    });

    it('measures the off switch at 3.55:1 and 5.83:1 at least, as G2 says', () => {
      const thumb = byForeground('color.text.secondary').filter(([, , , kind]) => kind === 'ui');

      expect(lowestAnywhere(byForeground('color.border.strong'))).toBe(3.55);
      expect(lowestAnywhere(thumb)).toBe(5.83);
    });

    // D-INACTIVE: 5.83:1, as G2 gives the inactive button, and above 7:1 in the 7:1 themes.
    it('measures the text of an inactive control on surface.alt as text, at 5.83:1 at least', () => {
      const inactive = CONTROL_PAIRS.filter(([, , , kind]) => kind === 'text');

      expect(lowest(inactive)).toEqual({
        light: '5.83',
        dark: '8.93',
        highContrast: '9.08',
        darkHighContrast: '13.16',
      });
    });

    it('measures the border of a control on hover and pressed at the lowest that G1 gives', () => {
      expect(
        lowest(byForeground('color.control.border-hover', 'color.control.border-pressed')),
      ).toEqual({ light: '5.09', dark: '5.48', highContrast: '13.64', darkHighContrast: '12.50' });
    });

    it('measures the border of a field in error at 3.27:1 at least, on a dark sheet', () => {
      const errorBorder = byForeground('color.status.error.border');

      expect(lowestAnywhere(errorBorder)).toBe(3.27);
      expect(lowest(errorBorder).dark).toBe('3.27');
    });
  });

  // What the checkbox, the switch and the onboarding option add (G2 § 0.2, PR-17 and PR-18, and
  // the PO's decisions of 17/11/2026). All shapes, at 3:1, and at 4.5:1 in the 7:1 themes.
  describe('the checkbox, the switch and the onboarding option', () => {
    it('checks the on switch, the chosen option, the box of the checkbox and the ring of the radio', () => {
      expect(
        CHOICE_PAIRS.map(([, foreground, background, kind]) => [foreground, background, kind]),
      ).toEqual([
        // The on switch: its thumb and its check against its track, at rest, on hover and pressed,
        // where the track takes the colors of the primary button (D-CONTROLSTATES).
        ...['color.brand.primary', 'color.brand.primary-hover', 'color.brand.primary-pressed'].map(
          (track) => ['color.brand.on-primary', track, 'ui'],
        ),
        // The border of the on switch's track and of the chosen option, on the three surfaces.
        ...SURFACES.map((background) => ['color.brand.primary-border', background, 'ui']),
        // The dot of the chosen option, on the card.
        ['color.brand.primary-text', 'color.surface.raised', 'ui'],
        // The border of the checkbox against its own background, and the ring of a radio on the card.
        ['checkbox.border', 'checkbox.background', 'ui'],
        ['color.border.strong', 'color.surface.raised', 'ui'],
      ]);
    });

    it('passes them all in the four themes', () => {
      const report = checkComponentContrast(readThemes(), { pairs: CHOICE_PAIRS });

      expect(report).toMatchObject({ passed: 36, total: 36, failures: 0 });
    });

    it('measures the thumb and the check of the on switch at 5.46:1 at least', () => {
      const thumb = CHOICE_PAIRS.filter(
        ([, foreground]) => foreground === 'color.brand.on-primary',
      );

      expect(lowest(thumb)).toEqual({
        light: '5.46',
        dark: '5.63',
        highContrast: '8.29',
        darkHighContrast: '9.01',
      });
    });

    it('measures the brand border of the on switch and of the chosen option at 4.54:1 at least', () => {
      const border = CHOICE_PAIRS.filter(
        ([, foreground]) => foreground === 'color.brand.primary-border',
      );

      expect(lowest(border)).toEqual({
        light: '4.54',
        dark: '5.98',
        highContrast: '7.20',
        darkHighContrast: '9.54',
      });
    });
  });

  // D-OVERLAYBORDER (PO, 18/11/2026): the border of the sheet and the dialog, `color.overlay.border`,
  // against what lies on each side of it: the scrim laid over the canvas, and the sheet itself. In
  // the light themes it is `surface.raised`, the sheet, so it is out of sight and not measured.
  describe('the border of the overlays', () => {
    const DARK = ['dark', 'darkHighContrast'];

    it('checks it against the scrim over the canvas and against the sheet, in the dark themes', () => {
      expect(
        OVERLAY_PAIRS.map(([, foreground, background, kind, { themes }]) => [
          foreground,
          background,
          kind,
          themes,
        ]),
      ).toEqual([
        ['color.overlay.border', ['color.scrim.modal', 'color.surface.default'], 'ui', DARK],
        ['color.overlay.border', 'color.surface.raised', 'ui', DARK],
      ]);
    });

    it('passes them in the two dark themes, and counts them in no other', () => {
      const report = checkComponentContrast(readThemes(), { pairs: OVERLAY_PAIRS });

      expect(report).toMatchObject({ passed: 4, total: 4, failures: 0 });
      expect(report.lines.filter((line) => line.includes('not drawn in'))).toHaveLength(4);
    });

    it('measures them at the lowest that the PO gives: 3.65 and 3.02 in dark, 6.52 and 5.84 at 7:1', () => {
      const themes = readThemes();
      const measured = (theme) =>
        OVERLAY_PAIRS.map(([, foreground, background]) =>
          ratio(colorOf(themes[theme], foreground), colorOf(themes[theme], background)).toFixed(2),
        );

      expect(measured('dark')).toEqual(['3.65', '3.02']);
      expect(measured('darkHighContrast')).toEqual(['6.52', '5.84']);
    });
  });

  // D-TOASTBORDER (PO, 19/11/2026): the toast has no border, so its fill must stand out from the
  // surfaces by itself. G1's annex A already measures it against the canvas (`PAIRS`) and, as
  // `text.primary`, against the card in the four themes; against `surface.alt` it does so only in
  // dark at 7:1.
  describe('the toast with no border', () => {
    it('checks its fill against surface.alt, the one surface that annex A leaves out', () => {
      expect(
        TOAST_PAIRS.map(([, foreground, background, kind]) => [foreground, background, kind]),
      ).toEqual([['toast.background', 'color.surface.alt', 'ui']]);

      const report = checkComponentContrast(readThemes(), { pairs: TOAST_PAIRS });

      expect(report).toMatchObject({ passed: 4, total: 4, failures: 0 });
    });

    it('stands out from the three surfaces at the lowest that the PO gives, 12.64:1', () => {
      const themes = readThemes();
      const lowest = (theme) =>
        Math.min(
          ...['color.surface.default', 'color.surface.alt', 'color.surface.raised'].map((surface) =>
            ratio(colorOf(themes[theme], 'toast.background'), colorOf(themes[theme], surface)),
          ),
        ).toFixed(2);

      expect(
        Object.fromEntries(Object.keys(themes).map((theme) => [theme, lowest(theme)])),
      ).toEqual({
        light: '13.07',
        dark: '12.64',
        highContrast: '15.94',
        darkHighContrast: '16.31',
      });
    });
  });

  describe('a translucent color laid over another', () => {
    // G1, annex A: the veil of the 7:1 themes over a white photo, the worst case, is #555250.
    it('composites as the browser does, as G1 measures the veil of the photo', () => {
      expect(over('#140F0CB8', '#FFFFFF')).toBe('#555250');
      expect(over('#1C1613A3', '#1C1613')).toBe('#1C1613');
      expect(over('#B5452A', '#FFFFFF')).toBe('#B5452A');
    });

    it('resolves the layers of a background from the top down, as the colors of a theme', () => {
      const resolve = (key) => ({ veil: '#140F0CB8', page: '#FFFFFF' })[key];

      expect(colorOf(resolve, ['veil', 'page'])).toBe('#555250');
      expect(colorOf(resolve, 'page')).toBe('#FFFFFF');
      expect(colorOf(resolve, ['veil', 'missing'])).toBeUndefined();
    });

    it('fails a background whose lowest layer is translucent, because then its color is unknown', () => {
      const onVeil = [
        'on the veil',
        'color.text.primary',
        ['color.scrim.photo', 'color.scrim.photo'],
        'text',
      ];

      const report = checkComponentContrast(readThemes(), { pairs: [onVeil] });

      expect(report).toMatchObject({ passed: 0, total: 4, failures: 4 });
      expect(
        report.lines.filter((line) =>
          /^# on the veil · TRANSLUCENT in .+: color\.scrim\.photo #/.test(line),
        ),
      ).toHaveLength(4);
    });
  });

  it('counts a pair only in the themes where it is drawn', () => {
    const darkOnly = [
      'dark only',
      'color.text.primary',
      'color.surface.default',
      'text',
      { themes: ['dark'] },
    ];

    const blackControl = ['control', 'color.surface.default', 'color.surface.default', 'text'];

    const report = checkComponentContrast(SAME_EVERYWHERE, {
      pairs: [darkOnly],
      negativeControl: blackControl,
    });

    expect(report).toMatchObject({ passed: 1, total: 1, failures: 0 });
    expect(report.lines.filter((line) => line.includes('dark only · not drawn in'))).toHaveLength(
      3,
    );
  });

  it('checks the six lists unless it is given others, as `pnpm check:contrast` does', () => {
    const report = checkComponentContrast(readThemes());

    expect(report).toMatchObject({ passed: 204, total: 204, failures: 0 });
  });

  it('detects the negative control in the two dark themes, with the real tokens', () => {
    const { lines } = checkComponentContrast(readThemes());

    expect(lines.filter((line) => line.includes('fails, as it should'))).toHaveLength(2);
  });

  it('fails a pair below its threshold, in every theme', () => {
    const canvasOnItself = [
      'deliberately failing · the canvas on itself',
      'color.surface.default',
      'color.surface.default',
      'text',
    ];

    const report = checkComponentContrast(readThemes(), { pairs: [...PAIRS, canvasOnItself] });

    expect(report).toMatchObject({ passed: 88, total: 92, failures: 4 });
    expect(
      report.lines.filter((line) => line.includes('the canvas on itself') && line.endsWith('FAIL')),
    ).toHaveLength(4);
  });

  it('asks text for 7:1 in the 7:1 themes, and for 4.5:1 in the others', () => {
    const grayText = ['gray text', 'color.text.secondary', 'color.surface.default', 'text'];
    const blackControl = ['control', 'color.surface.default', 'color.surface.default', 'text'];

    const report = checkComponentContrast(SAME_EVERYWHERE, {
      pairs: [grayText],
      negativeControl: blackControl,
    });

    expect(report).toMatchObject({ passed: 2, total: 4, failures: 2 });
  });

  it('asks a shape for 4.5:1 in the 7:1 themes, and for 3:1 in the others', () => {
    const grayShape = ['gray shape', 'color.text.secondary', 'color.surface.default', 'ui'];
    const blackControl = ['control', 'color.surface.default', 'color.surface.default', 'text'];

    const report = checkComponentContrast(SAME_EVERYWHERE, {
      pairs: [grayShape],
      negativeControl: blackControl,
    });

    expect(report).toMatchObject({ passed: 4, total: 4, failures: 0 });
  });

  it('fails when a token of a pair does not resolve to a color, and says which', () => {
    const missing = ['missing', 'color.does-not-exist', 'color.surface.default', 'text'];

    const report = checkComponentContrast(readThemes(), { pairs: [...PAIRS, missing] });

    expect(report).toMatchObject({ passed: 88, total: 92, failures: 4 });
    expect(report.lines.filter((line) => line.includes('color.does-not-exist'))).toHaveLength(4);
  });

  it('keeps checking the other pairs of a theme when one of them does not resolve', () => {
    const missing = ['missing', 'color.does-not-exist', 'color.surface.default', 'text'];
    const canvasOnItself = [
      'the canvas on itself',
      'color.surface.default',
      'color.surface.default',
      'text',
    ];

    const report = checkComponentContrast(readThemes(), {
      pairs: [...PAIRS, missing, canvasOnItself],
    });

    // Every pair of every theme ends in one verdict, so the summary adds up.
    expect(report).toMatchObject({ passed: 88, total: 96, failures: 8 });
    expect(
      report.lines.filter((line) => line.includes('the canvas on itself') && line.endsWith('FAIL')),
    ).toHaveLength(4);
  });

  it('fails a pair with a translucent color on its own, and says which, instead of stopping', () => {
    // The photo veil has an alpha channel in every theme: its contrast depends on the photo.
    const veil = ['the photo veil', 'color.scrim.photo', 'color.surface.default', 'text'];
    const canvasOnItself = [
      'the canvas on itself',
      'color.surface.default',
      'color.surface.default',
      'text',
    ];

    const report = checkComponentContrast(readThemes(), {
      pairs: [...PAIRS, veil, canvasOnItself],
    });

    expect(report).toMatchObject({ passed: 88, total: 96, failures: 8 });
    expect(
      report.lines.filter((line) =>
        /^# the photo veil · TRANSLUCENT in .+: color\.scrim\.photo #[0-9A-F]{8}$/.test(line),
      ),
    ).toHaveLength(4);
    expect(
      report.lines.filter((line) => line.includes('the canvas on itself') && line.endsWith('FAIL')),
    ).toHaveLength(4);
  });

  it('fails when the negative control passes in a dark theme, because then it proves nothing', () => {
    const passingControl = ['control', 'color.text.primary', 'color.surface.default', 'text'];

    const report = checkComponentContrast(SAME_EVERYWHERE, {
      pairs: [],
      negativeControl: passingControl,
    });

    expect(report.failures).toBe(2);
    expect(report.lines.filter((line) => line.includes('NOT DETECTED'))).toHaveLength(2);
  });
});
