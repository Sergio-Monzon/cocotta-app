import { describe, expect, it } from 'vitest';

import {
  checkComponentContrast,
  isHighContrast,
  PAIRS,
  readThemes,
  STATE_PAIRS,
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

  it('checks both lists unless it is given others, as `pnpm check:contrast` does', () => {
    const report = checkComponentContrast(readThemes());

    expect(report).toMatchObject({ passed: 112, total: 112, failures: 0 });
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
