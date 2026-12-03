import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

import type { FormatFnArguments } from 'style-dictionary/types';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

import { blockFormat, buildTokens, type BuiltTokens } from '../src/build-tokens.ts';

// The selectors and the values come from G1's token README, the reference for this build.
const COMMON = ':root';
const LIGHT = ':root, [data-theme="light"]';
const DARK = '[data-theme="dark"]';
const HIGH_CONTRAST = '[data-contrast="more"]:not([data-theme="dark"])';
const DARK_HIGH_CONTRAST = '[data-theme="dark"][data-contrast="more"]';
const REDUCED_MOTION = '[data-motion="reduce"]';

const THEMES = [LIGHT, DARK, HIGH_CONTRAST, DARK_HIGH_CONTRAST];

type Blocks = Map<string, Map<string, string>>;

/** Splits the stylesheet into its rules, each with its variables, keeping the order of the file. */
function parseBlocks(css: string): Blocks {
  const blocks: Blocks = new Map();
  for (const [, selector, body] of css.matchAll(/^(.+?) \{\n([\s\S]*?)^\}/gm)) {
    const variables = new Map<string, string>();
    for (const [, name, value] of (body ?? '').matchAll(/^\s*(--[\w-]+): (.*);$/gm)) {
      variables.set(name ?? '', value ?? '');
    }
    blocks.set(selector ?? '', variables);
  }
  return blocks;
}

function block(blocks: Blocks, selector: string): Map<string, string> {
  const variables = blocks.get(selector);
  if (variables === undefined) throw new Error(`No block for ${selector}`);
  return variables;
}

describe('buildTokens', () => {
  let built: BuiltTokens;
  let blocks: Blocks;

  beforeAll(async () => {
    built = await buildTokens();
    blocks = parseBlocks(built.css);
  });

  it('emits all four themes, light before dark because they tie on specificity', () => {
    const selectors = [...blocks.keys()];

    for (const theme of THEMES) expect(selectors).toContain(theme);
    expect(selectors.indexOf(LIGHT)).toBeLessThan(selectors.indexOf(DARK));
  });

  it('gives every theme exactly the same variables', () => {
    const [first, ...others] = THEMES.map((theme) => [...block(blocks, theme).keys()].sort());

    expect(first?.length).toBeGreaterThan(0);
    for (const other of others) expect(other).toEqual(first);
  });

  it('resolves each theme to its own values', () => {
    const surface = THEMES.map((theme) => block(blocks, theme).get('--cc-color-surface-default'));

    expect(surface).toEqual(['#FBF6EF', '#1C1613', '#FFFFFF', '#120D0B']);
    expect(block(blocks, LIGHT).get('--cc-color-brand-primary')).toBe('#B5452A');
    expect(block(blocks, LIGHT).get('--cc-color-scrim-photo')).toBe('#1C1613A3');
    expect(block(blocks, DARK_HIGH_CONTRAST).get('--cc-color-text-primary')).toBe('#FFF8F2');
    expect(block(blocks, DARK_HIGH_CONTRAST).get('--cc-color-scrim-photo')).toBe('#140F0CB8');
  });

  it('emits the number of variables that G1 counted in its own compilation, plus the fluid sizes', () => {
    // G1 counted 367 shared variables, with the fluid sizes still in `$extensions`, 369 since the
    // two component tokens of 15/11/2026, 378 since the nine of 17/11/2026, 379 since the check of
    // the switch of 18/11/2026, 384 since the overlays, the sheet and the hairline, of the same day
    // (G1 § 5), 385 since the velocity that dismisses a sheet, of 19/11/2026 (G1 § 6), and 386 since
    // the width of a form page, of 3/12/2026 (G2-T14). M1 adds those 5 fluid sizes. Each theme has
    // G1's 57, the two control borders of 17/11/2026 and the border of the overlays of 18/11/2026.
    expect(block(blocks, COMMON).size).toBe(386 + 5);
    expect(block(blocks, LIGHT).size).toBe(60);
  });

  it('emits the stroke of every icon and the underline offset of links (G1 § 5, M1)', () => {
    const common = block(blocks, COMMON);

    // A number with no unit, because the stroke grows with the icon on its 24-unit grid.
    expect(common.get('--cc-icon-stroke-width')).toBe('1.75');
    expect(common.get('--cc-link-underline-offset')).toBe('3px');
  });

  // The PO's decisions of 17/11/2026 (M1): D-ICONSIZE, D-CONTROLSIZES and D-CONTROLSCALE.
  it('emits the sizes of a lone icon on the scale of E4, in rem (G1 § 5, D-ICONSIZE)', () => {
    const sizes = [...block(blocks, COMMON)].filter(([name]) => name.startsWith('--cc-icon-size-'));

    expect(Object.fromEntries(sizes)).toEqual({
      '--cc-icon-size-xs': '1rem',
      '--cc-icon-size-sm': '1.25rem',
      '--cc-icon-size-md': '1.5rem',
      '--cc-icon-size-lg': '2rem',
      '--cc-icon-size-xl': '3rem',
    });
  });

  it('sizes the checkbox and the radio in rem, so they grow with the text, and the switch in px', () => {
    const common = block(blocks, COMMON);

    // G2's board draws them as `24px*var(--e)` and `22px*var(--e)`: 1.5 and 1.375 rem.
    expect(common.get('--cc-checkbox-size')).toBe('1.5rem');
    expect(common.get('--cc-radio-size')).toBe('1.375rem');
    expect(common.get('--cc-radio-border-width')).toBe('0.125rem');
    expect(common.get('--cc-radio-dot-size')).toBe('0.625rem');
    // 52 × 32, with the thumb 3 px inside: 32 - 2 × 3 = 26.
    expect(common.get('--cc-switch-height')).toBe('32px');
    expect(common.get('--cc-switch-thumb-size')).toBe('26px');
    // D-SWITCHCHECK (18/11/2026): the check of the switch is the board's 16 px, fixed like the rest
    // of the switch, so that it always fits its track; elsewhere a check is `icon.size.xs` (D-CHECK).
    expect(common.get('--cc-switch-check-size')).toBe('16px');
  });

  it('gives the border of a control its hover and pressed colors in each theme (D-STATETOKENS)', () => {
    const inEachTheme = (name: string) => THEMES.map((theme) => block(blocks, theme).get(name));

    // Neutral primitives of G1: 41 and 27 in light, 65 and 77 in dark, 14 and 7 in light at 7:1,
    // 88 and 94 in dark at 7:1.
    expect(inEachTheme('--cc-color-control-border-hover')).toEqual([
      '#6E5F55',
      '#AD9A8C',
      '#2B211C',
      '#E6DAD0',
    ]);
    expect(inEachTheme('--cc-color-control-border-pressed')).toEqual([
      '#4A3D35',
      '#CBBDB1',
      '#1A1310',
      '#F3ECE6',
    ]);
  });

  // The PO's decisions of 18/11/2026 (M1): D-OVERLAYBORDER, D-OVERLAYWIDTH and D-SMALLMEASURES.
  it('emits the measures of the overlays, of the handle of the sheet and of a hairline', () => {
    const common = block(blocks, COMMON);
    const names = [
      '--cc-overlay-border-width',
      '--cc-overlay-max-width',
      '--cc-sheet-handle-width',
      '--cc-sheet-handle-height',
      '--cc-border-width-hairline',
    ];

    expect(names.map((name) => common.get(name))).toEqual(['1.5px', '30rem', '40px', '5px', '1px']);
  });

  // The PO's decision of 25/11/2026 (M2, D-FORMLAYOUT), G2-T14 of G2's annex A: the column of a form
  // page is at most as wide as an overlay, 30 rem, in its own token, so that either can change alone.
  it('emits the maximum width of a form page, the same 30 rem as an overlay (G2-T14)', () => {
    const common = block(blocks, COMMON);

    expect(common.get('--cc-form-max-width')).toBe('30rem');
    expect(common.get('--cc-form-max-width')).toBe(common.get('--cc-overlay-max-width'));
  });

  it('gives the border of the overlays its color in each theme, out of sight in the light ones', () => {
    const inEachTheme = THEMES.map((theme) =>
      block(blocks, theme).get('--cc-color-overlay-border'),
    );

    // Light and light at 7:1: an alias of `surface.raised`, the surface of the sheet itself, as G2's
    // board draws it. Dark and dark at 7:1: the neutral primitives 48 and 62.
    expect(inEachTheme).toEqual([
      'var(--cc-color-surface-raised)',
      '#7D6E64',
      'var(--cc-color-surface-raised)',
      '#A39488',
    ]);
  });

  // The PO's decision of 19/11/2026 (M1, D-SWIPEVELOCITY): 0.5 px/ms, or 500 px/s, a number with no
  // unit, like the stroke of the icons. Reduced motion leaves it as it is: a person still flicks.
  it('emits the velocity of a flick that dismisses a sheet, in px/ms (G1 § 6)', () => {
    expect(block(blocks, COMMON).get('--cc-motion-velocity-dismiss')).toBe('0.5');
    expect(block(blocks, REDUCED_MOTION).has('--cc-motion-velocity-dismiss')).toBe(false);
  });

  it('emits the fluid web size of the five roles that G1 gives one, as G1 writes it', () => {
    const common = block(blocks, COMMON);
    const fluid = [...common].filter(([name]) => name.endsWith('-font-size-fluid'));

    expect(Object.fromEntries(fluid)).toEqual({
      '--cc-typography-display-font-size-fluid': 'clamp(2.125rem, 1.5rem + 2.5vw, 3rem)',
      '--cc-typography-h1-font-size-fluid': 'clamp(1.75rem, 1.4rem + 1.4vw, 2.25rem)',
      '--cc-typography-cook-step-font-size-fluid': 'clamp(2rem, 1.25rem + 2.5vw, 3rem)',
      '--cc-typography-cook-quantity-font-size-fluid': 'clamp(2.75rem, 2rem + 2.5vw, 3.75rem)',
      '--cc-typography-cook-timer-font-size-fluid': 'clamp(4.5rem, 3rem + 5vw, 7rem)',
    });
    // The fixed size stays: it is G1's `$value`, and the size of every other role.
    expect(common.get('--cc-typography-display-font-size')).toBe('3rem');
  });

  it('emits one variable per typography property, because the `font` shorthand loses tracking', () => {
    const common = block(blocks, COMMON);

    expect(common.get('--cc-typography-body-font-family')).toMatch(/^Figtree, /);
    expect(common.get('--cc-typography-body-font-size')).toBe('1rem');
    expect(common.get('--cc-typography-body-font-weight')).toBe('var(--cc-font-weight-regular)');
    expect(common.get('--cc-typography-body-line-height')).toBe('1.5');
    expect(common.get('--cc-typography-display-letter-spacing')).toBe('-0.03rem');
    expect(common.get('--cc-font-family-heading')).toMatch(/^'Alacena Serif', /);
  });

  it('writes durations, dimensions and shadows as CSS values', () => {
    const common = block(blocks, COMMON);

    expect(common.get('--cc-motion-duration-base')).toBe('260ms');
    expect(common.get('--cc-radius-card')).toBe('20px');
    expect(block(blocks, LIGHT).get('--cc-elevation-card')).toContain('0px 1px 2px 0px');
    expect(block(blocks, DARK).get('--cc-elevation-card')).toBe('none');
    expect(built.css).not.toContain('[object Object]');
    expect(built.css).not.toContain('undefined');
  });

  it('only overrides motion in the reduced-motion block', () => {
    const reduced = block(blocks, REDUCED_MOTION);

    expect(reduced.get('--cc-motion-duration-base')).toBe('150ms');
    expect(reduced.get('--cc-motion-duration-fast')).toBe('0ms');
    expect(reduced.get('--cc-motion-distance-screen-enter')).toBe('0px');
    expect(reduced.size).toBe(5);
  });

  it('leaves out primitives and what is not CSS', () => {
    expect(built.css).not.toMatch(/--cc-ref-/);
    expect(built.css).not.toMatch(/--cc-brand-/);
    expect(built.css).not.toMatch(/--cc-marketing-/);
    expect(built.css).not.toMatch(/--cc-cook-compact-from-scale/);
  });

  it('points shared tokens at theme variables instead of freezing the light value', () => {
    const common = [...block(blocks, COMMON)];
    const light = block(blocks, LIGHT);
    const pointingAtTheme = common.filter(([, value]) =>
      [...value.matchAll(/var\((--[\w-]+)/g)].some(([, name]) => light.has(name ?? '')),
    );
    const withHex = common.filter(([, value]) => /#[0-9A-Fa-f]{3,8}\b/.test(value));

    // The number that G1 counted in its own compilation.
    expect(pointingAtTheme).toHaveLength(44);
    // The one literal color in G1's shared tokens: a decorative shadow written that way on purpose.
    expect(withHex.map(([name]) => name)).toEqual(['--cc-og-image-plate-elevation']);
  });

  it('has no var() without a definition', () => {
    const defined = new Set([...blocks.values()].flatMap((variables) => [...variables.keys()]));
    const used = [...built.css.matchAll(/var\((--[\w-]+)/g)].map(([, name]) => name ?? '');

    expect(used.length).toBeGreaterThan(0);
    expect(used.filter((name) => !defined.has(name))).toEqual([]);
  });

  it('exposes the surface colors the web manifest needs', () => {
    expect(built.surfaceColors).toEqual({ light: '#FBF6EF', dark: '#1C1613' });
  });

  it('produces the same bytes every time', async () => {
    const again = await buildTokens();

    expect(again.css).toBe(built.css);
  });
});

describe('buildTokens with tokens that break a rule of G1', () => {
  const folders: string[] = [];

  /** Writes token files to a new folder, with a canvas color in each theme, and returns its URL. */
  async function tokenFolder(files: Record<string, unknown>): Promise<URL> {
    const folder = await mkdtemp(join(tmpdir(), 'cocotta-tokens-'));
    folders.push(folder);
    const canvas = (hex: string) => ({
      color: { surface: { default: { $type: 'color', $value: hex } } },
    });
    const all = {
      'semantic/light.json': canvas('#FFFFFF'),
      'semantic/dark.json': canvas('#000000'),
      'semantic/high-contrast.json': canvas('#FFFFFF'),
      'semantic/dark-high-contrast.json': canvas('#000000'),
      ...files,
    };
    for (const [file, tokens] of Object.entries(all)) {
      const path = join(folder, file);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, JSON.stringify(tokens));
    }
    return pathToFileURL(`${folder}/`);
  }

  afterAll(async () => {
    await Promise.all(folders.map((folder) => rm(folder, { recursive: true, force: true })));
  });

  it('refuses a shared token that freezes the value of one theme', async () => {
    // A primitive in the value makes the whole value resolve, the theme color included, so each
    // theme writes a different shared block.
    const folder = await tokenFolder({
      'primitives/color.json': { ref: { 'line-style': { $type: 'string', $value: 'solid' } } },
      'semantic/global.json': {
        outline: { $type: 'string', $value: '2px {ref.line-style} {color.surface.default}' },
      },
    });

    await expect(buildTokens(folder)).rejects.toThrow(
      'The shared tokens differ between themes: one of them froze a theme value.',
    );
  });

  it('fails on a warning of Style Dictionary, such as a CSS variable pointing outside the CSS', async () => {
    // `scale.compact` only goes to TypeScript, so `var(--cc-scale-compact)` would never be defined.
    const folder = await tokenFolder({
      'semantic/global.json': {
        scale: {
          compact: {
            $type: 'number',
            $value: 1.3,
            $extensions: { cocotta: { platforms: ['ts'] } },
          },
        },
        size: { compact: { $type: 'number', $value: '{scale.compact}' } },
      },
    });

    await expect(buildTokens(folder)).rejects.toThrow('filtered out token references');
  });

  it('fails on a reference that does not resolve (G1, references)', async () => {
    const folder = await tokenFolder({
      'semantic/global.json': { gap: { $type: 'number', $value: '{space.missing}' } },
    });

    // The build runs silent, so Style Dictionary names the reference only with `verbose`.
    await expect(buildTokens(folder)).rejects.toThrow(
      'Some token references (1) could not be found',
    );
  });

  it('fails on references that form a cycle (G1, references)', async () => {
    const folder = await tokenFolder({
      'semantic/global.json': {
        first: { $type: 'number', $value: '{second}' },
        second: { $type: 'number', $value: '{first}' },
      },
    });

    // Both references exist, so the cycle is the only error. Style Dictionary counts it as a
    // reference that could not be found.
    await expect(buildTokens(folder)).rejects.toThrow('Reference Errors');
  });
});

describe('the format cocotta/css/block', () => {
  it('stops without `unfilteredTokens`, instead of looking references up in one block only', () => {
    // With only the tokens of the block it writes, the warning about filtered out references would
    // come back for G1's design, in which a shared token points at the theme block.
    const args: FormatFnArguments = {
      dictionary: { tokens: {}, allTokens: [], tokenMap: new Map() },
      file: { destination: 'own.css' },
      options: {},
      platform: {},
    };

    expect(() => blockFormat(args)).toThrow('cocotta/css/block needs `unfilteredTokens`');
  });
});
