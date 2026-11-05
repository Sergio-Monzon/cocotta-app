// Compiles the G1 tokens to CSS variables. G1's token README is the specification for this build:
// the selectors, the filters and the rule for `outputReferences` all come from it.
import { fileURLToPath } from 'node:url';

import StyleDictionary from 'style-dictionary';
import { formats, transforms, transformTypes } from 'style-dictionary/enums';
import type { TransformedToken } from 'style-dictionary/types';

/** The four themes. A new theme or token goes into all of them at once (G1). */
const THEMES = [
  { file: 'semantic/light.json', selector: ':root, [data-theme="light"]' },
  // After light: `:root` and `[data-theme="dark"]` tie on specificity, so the later one wins.
  { file: 'semantic/dark.json', selector: '[data-theme="dark"]' },
  {
    file: 'semantic/high-contrast.json',
    selector: '[data-contrast="more"]:not([data-theme="dark"])',
  },
  {
    file: 'semantic/dark-high-contrast.json',
    selector: '[data-theme="dark"][data-contrast="more"]',
  },
];

const LIGHT_FILE = 'semantic/light.json';
const DARK_FILE = 'semantic/dark.json';

/** Read by every theme, to resolve references and to emit the shared block. */
const SHARED_FILES = [
  'primitives/color.json',
  'primitives/dimension.json',
  'semantic/global.json',
  'semantic/color-aliases.json',
  'typography.json',
  'motion.json',
  'component/*.json',
];

const REDUCED_MOTION = { file: 'motion-reduce.json', selector: '[data-motion="reduce"]' };

const SHARED_SELECTOR = ':root';
const SURFACE_COLOR_NAME = 'cc-color-surface-default';

export interface BuiltTokens {
  css: string;
  /** For what cannot read a CSS variable: the web manifest and `<meta name="theme-color">`. */
  surfaceColors: { light: string; dark: string };
}

function tokenPath(file: string): string {
  // Style Dictionary reads these as globs, which only take forward slashes.
  return fileURLToPath(new URL(`../tokens/${file}`, import.meta.url)).replaceAll('\\', '/');
}

/** Out of the CSS: primitives, and tokens limited to other platforms in their `$extensions`. */
function goesToCss(token: TransformedToken): boolean {
  const extensions = token.$extensions as { cocotta?: { platforms?: string[] } } | undefined;
  return token.path[0] !== 'ref' && (extensions?.cocotta?.platforms?.includes('css') ?? true);
}

/**
 * A reference to a primitive resolves to its value, because primitives are not emitted. Any other
 * reference stays as `var()`, so a shared token follows the theme that the page has active.
 */
function keepsReference(token: TransformedToken): boolean {
  return !JSON.stringify(token.original.$value).includes('{ref.');
}

const dictionary = new StyleDictionary({
  // Style Dictionary warns about every reference that a block leaves outside itself. Here that is
  // by design: shared tokens point at the block of the active theme, and a test checks that each
  // variable exists.
  log: { warnings: 'disabled', verbosity: 'silent' },
  hooks: {
    transforms: {
      // The predefined `time/seconds` would turn `260ms` into `0.26s`, and G1 writes milliseconds.
      'cocotta/duration/css': {
        type: transformTypes.value,
        filter: (token) => token.$type === 'duration',
        transform: (token) => {
          const { value, unit } = token.$value as { value: number; unit: string };
          return `${String(value)}${unit}`;
        },
      },
      // An empty `shadow` would be an empty declaration, and `var()` would then invalidate the rule.
      'cocotta/shadow/none': {
        type: transformTypes.value,
        filter: (token) =>
          token.$type === 'shadow' && Array.isArray(token.$value) && token.$value.length === 0,
        transform: () => 'none',
      },
    },
  },
});

interface Pass {
  /** Files that only resolve references. */
  include: string[];
  /** The file whose tokens go in `selector`. */
  source: string;
  selector: string;
}

/**
 * Compiles one file on top of the shared tokens. Returns its block, the shared block as this pass
 * sees it, and the file's own tokens.
 */
async function compile({ include, source, selector }: Pass) {
  const options = { outputReferences: keepsReference, showFileHeader: false };
  const sd = await dictionary.extend({
    include: include.map(tokenPath),
    source: [tokenPath(source)],
    // One variable per property: the `font` shorthand drops `letterSpacing` (G1).
    expand: { include: ['typography'] },
    platforms: {
      css: {
        prefix: 'cc',
        // Not the predefined `css` group: its `color/css` rewrites G1's hexadecimal values.
        transforms: [
          transforms.nameKebab,
          transforms.sizeRem,
          transforms.fontFamilyCss,
          transforms.cubicBezierCss,
          'cocotta/duration/css',
          'cocotta/shadow/none',
          transforms.shadowCssShorthand,
        ],
        files: [
          {
            destination: 'shared.css',
            format: formats.cssVariables,
            filter: (token: TransformedToken) => goesToCss(token) && !token.isSource,
            options: { ...options, selector: SHARED_SELECTOR },
          },
          {
            destination: 'own.css',
            format: formats.cssVariables,
            filter: (token: TransformedToken) => goesToCss(token) && token.isSource,
            options: { ...options, selector },
          },
        ],
      },
    },
  });

  const [shared, own] = await sd.formatPlatform('css');
  const { allTokens } = await sd.getPlatformTokens('css');
  return { shared: String(shared?.output), own: String(own?.output), tokens: allTokens };
}

export async function buildTokens(): Promise<BuiltTokens> {
  const sharedBlocks = new Set<string>();
  const themeBlocks: string[] = [];
  const surfaceColors = new Map<string, string>();

  for (const { file, selector } of THEMES) {
    const { shared, own, tokens } = await compile({
      include: SHARED_FILES,
      source: file,
      selector,
    });
    sharedBlocks.add(shared);
    themeBlocks.push(own);
    const surface = tokens.find(({ name }) => name === SURFACE_COLOR_NAME);
    if (surface === undefined) throw new Error(`Missing token ${SURFACE_COLOR_NAME} in ${file}.`);
    surfaceColors.set(file, String(surface.$value));
  }

  // Each theme compiles the shared block on its own. If the results differ, a value of one theme
  // got frozen into a shared token, and the other themes would show it.
  if (sharedBlocks.size !== 1) {
    throw new Error('The shared tokens differ between themes: one of them froze a theme value.');
  }

  const reducedMotion = await compile({
    include: [...SHARED_FILES, LIGHT_FILE],
    source: REDUCED_MOTION.file,
    selector: REDUCED_MOTION.selector,
  });

  return {
    css: [...sharedBlocks, ...themeBlocks, reducedMotion.own].join('\n'),
    surfaceColors: {
      light: surfaceColors.get(LIGHT_FILE) ?? '',
      dark: surfaceColors.get(DARK_FILE) ?? '',
    },
  };
}
