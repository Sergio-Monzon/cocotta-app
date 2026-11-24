// G1's tests for the CI that read the token files themselves, from the table «Pruebas en
// integración continua» of G1's token README. G1 says it validated its tokens with a script of its
// own, but that script is not in the vault, so each test is written from that table and cites its
// row, or the section of `G1_Fundamentos.md` that it reads. The tests on the compiled CSS are in
// `build-tokens.test.ts`, and the contrast tests in `tools/test/check-contrast.test.mjs`.
import { globSync, readFileSync } from 'node:fs';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

import { describe, expect, it } from 'vitest';

const FOLDER = fileURLToPath(new URL('../tokens/', import.meta.url));

/** Every token file, with forward slashes, as G1 names them. */
const FILES = globSync('**/*.json', { cwd: FOLDER })
  .map((file) => file.split(sep).join('/'))
  .sort();

interface Token {
  $type?: string;
  $value?: unknown;
  $extensions?: { cocotta?: { web?: { fontSizeFluid?: string } } };
}

interface Dimension {
  value: number;
  unit: string;
}

function text(file: string): string {
  return readFileSync(join(FOLDER, file), 'utf8');
}

function read(file: string): Record<string, unknown> {
  return JSON.parse(text(file)) as Record<string, unknown>;
}

/** Every token of a file, by its dotted path, with the `$type` it inherits from its groups. */
function tokensOf(tree: Record<string, unknown>, path: string[] = [], type?: string) {
  const found = new Map<string, Token>();
  for (const [key, value] of Object.entries(tree)) {
    if (key.startsWith('$') || typeof value !== 'object' || value === null) continue;
    const node = value as Token & Record<string, unknown>;
    const at = [...path, key];
    if ('$value' in node) found.set(at.join('.'), { ...node, $type: node.$type ?? type });
    else for (const entry of tokensOf(node, at, node.$type ?? type)) found.set(...entry);
  }
  return found;
}

function token(tokens: Map<string, Token>, path: string): Token {
  const found = tokens.get(path);
  if (found === undefined) throw new Error(`No token ${path}`);
  return found;
}

/**
 * The colors inside a token's value: the `color` of each layer of a shadow, or of another composite
 * value. A shadow written as one string, such as a reference, is read whole, so no color hides in it.
 */
function colorsInside({ $type, $value }: Token): unknown[] {
  return (Array.isArray($value) ? $value : [$value]).flatMap((layer: unknown) => {
    if (typeof layer === 'object' && layer !== null && 'color' in layer) return [layer.color];
    return $type === 'shadow' && typeof layer === 'string' ? [layer] : [];
  });
}

/** G1's format: six or eight hexadecimal digits, or a reference. */
const HEX_OR_REFERENCE = /^(#[0-9A-Fa-f]{6}([0-9A-Fa-f]{2})?|\{[^{}]+\})$/;

/** A duration of G1, `{ value, unit: 'ms' }`, in milliseconds. */
function ms(found: Token): number {
  const { value, unit } = found.$value as Dimension;
  return unit === 'ms' ? value : Number.NaN;
}

/** A font size of G1 in CSS pixels: `rem` × 16, as PR-27 measures it. Any other unit gives NaN. */
function px({ value, unit }: Dimension): number {
  if (unit === 'rem') return value * 16;
  return unit === 'px' ? value : Number.NaN;
}

describe('G1 · layers (no component reads a primitive)', () => {
  it('keeps `{ref.` out of the component files, typography and motion', () => {
    const layered = FILES.filter(
      (file) =>
        file.startsWith('component/') ||
        ['typography.json', 'motion.json', 'motion-reduce.json'].includes(file),
    );

    expect(layered).toHaveLength(7);
    expect(layered.filter((file) => text(file).includes('{ref.'))).toEqual([]);
  });
});

describe('G1 · format', () => {
  it('writes every color as six or eight hexadecimal digits, or as a reference', () => {
    const colors = FILES.flatMap((file) =>
      [...tokensOf(read(file))]
        .filter(([, found]) => found.$type === 'color')
        .map(([path, found]) => [`${file}: ${path}`, String(found.$value)] as const),
    );
    const wrong = colors.filter(([, value]) => !HEX_OR_REFERENCE.test(value));

    // 128 primitives, the same 57 in each of the four themes (G1's token README: its 54, the two
    // control borders of 17/11/2026 and the border of the overlays of 18/11/2026), 14 aliases and 32
    // in the components. Exact, so that a lost token fails too.
    expect(colors).toHaveLength(402);
    expect(wrong).toEqual([]);
  });

  it('writes every color inside a shadow, or another composite value, the same way', () => {
    // The PO, 14/11/2026: the format rule of G1 also covers the colors inside a shadow.
    const colors = FILES.flatMap((file) =>
      [...tokensOf(read(file))].flatMap(([path, found]) =>
        colorsInside(found).map((value) => [`${file}: ${path}`, String(value)] as const),
      ),
    );
    const wrong = colors.filter(([, value]) => !HEX_OR_REFERENCE.test(value));

    // The two layers of `elevation.card` in the light theme (the other themes have none), the plate
    // of the OG image, and `card.elevation`, which points at `elevation.card`.
    expect(colors).toHaveLength(4);
    expect(wrong).toEqual([]);
  });

  it('has no `$description` at the root of a file', () => {
    expect(FILES.filter((file) => '$description' in read(file))).toEqual([]);
  });
});

describe('G1 · PR-27, 13 px as the minimum size of text', () => {
  const roles = [...tokensOf(read('typography.json'))].filter(
    ([, found]) => found.$type === 'typography',
  );

  it('gives each of the 20 typography roles at least 13 px on the web', () => {
    const below = roles
      .filter(([, found]) => !(px((found.$value as { fontSize: Dimension }).fontSize) >= 13))
      .map(([path]) => path);

    expect(roles).toHaveLength(20);
    expect(below).toEqual([]);
  });

  it('keeps each fluid size at 13 px or more, with bounds in rem that follow the root size', () => {
    // G1 § 4: ACC-1 scales the root font size, and the web uses `rem` for type.
    const fluid = roles.flatMap(([path, found]) => {
      const size = found.$extensions?.cocotta?.web?.fontSizeFluid;
      return size === undefined ? [] : [[path, size] as const];
    });
    const wrong = fluid.filter(([, size]) => {
      const match = /^clamp\(([\d.]+)rem, [\d.]+rem \+ [\d.]+vw, ([\d.]+)rem\)$/.exec(size);
      const [min, max] = [Number(match?.[1]), Number(match?.[2])];
      return !(min * 16 >= 13 && max >= min);
    });

    expect(fluid).toHaveLength(5);
    expect(wrong).toEqual([]);
  });
});

describe('G1 · motion', () => {
  const motion = tokensOf(read('motion.json'));
  const reduced = tokensOf(read('motion-reduce.json'));

  it('keeps every loop within `motion.limit.loop-max`', () => {
    // G1 § 6: dozing, the one loop in the tokens, runs `doze-cycles` cycles of `doze-cycle`.
    const cycles = token(motion, 'motion.limit.doze-cycles').$value as number;
    const dozing = ms(token(motion, 'motion.duration.doze-cycle')) * cycles;

    expect(dozing).toBeLessThanOrEqual(ms(token(motion, 'motion.limit.loop-max')));
  });

  it('overrides only tokens of `motion.json`, with the same type (parity of an overlay)', () => {
    const strays = [...reduced].filter(([path, found]) => motion.get(path)?.$type !== found.$type);

    expect(reduced.size).toBeGreaterThan(0);
    expect(strays.map(([path]) => path)).toEqual([]);
  });

  it('moves nothing with reduced motion: every distance is 0', () => {
    const distances = [...motion.keys()].filter((path) => path.startsWith('motion.distance.'));
    const moving = distances.filter((path) => {
      const override = reduced.get(path)?.$value as Dimension | undefined;
      return override?.value !== 0;
    });

    expect(distances.length).toBeGreaterThan(0);
    expect(moving).toEqual([]);
  });

  it('keeps every reduced duration within `motion.duration.reduce-crossfade`', () => {
    // G1 § 6: with reduced motion, a fade lasts 150 ms at most, or nothing at all.
    const crossfade = ms(token(motion, 'motion.duration.reduce-crossfade'));
    const durations = [...reduced].filter(([, found]) => found.$type === 'duration');
    const longer = durations.filter(([, found]) => !(ms(found) <= crossfade));

    expect(durations.length).toBeGreaterThan(0);
    expect(longer.map(([path]) => path)).toEqual([]);
  });
});

describe('G1 · photo caption, T-8', () => {
  it('allows one line over the photo in the 7:1 themes, and two in the others', () => {
    // G1 § 7.4: in the 7:1 themes, a caption of two lines always goes below the photo.
    const maxLines = (theme: string) =>
      token(tokensOf(read(`semantic/${theme}.json`)), 'photo.caption.max-lines').$value;

    expect(
      ['light', 'dark', 'high-contrast', 'dark-high-contrast'].map((theme) => maxLines(theme)),
    ).toEqual([2, 2, 1, 1]);
  });
});
