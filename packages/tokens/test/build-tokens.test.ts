import { beforeAll, describe, expect, it } from 'vitest';

import { buildTokens, type BuiltTokens } from '../src/build-tokens.ts';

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

  it('emits the number of variables that G1 counted in its own compilation', () => {
    expect(block(blocks, COMMON).size).toBe(367);
    expect(block(blocks, LIGHT).size).toBe(57);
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
