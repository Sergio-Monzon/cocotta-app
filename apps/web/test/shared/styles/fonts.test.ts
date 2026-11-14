import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

// Vite resolves each `url()` of `fonts.css` from the installed packages, and so does this test.
const require = createRequire(import.meta.url);

const FONTS_CSS = readFileSync(
  join(import.meta.dirname, '../../../src/shared/styles/fonts.css'),
  'utf8',
);

/** Each family of G1's font tokens, and the package that has its files. */
const FAMILIES = { 'Alacena Serif': 'fraunces', Figtree: 'figtree' } as const;

interface Face {
  family: string;
  src: string;
  subset: string;
  unicodeRange: string;
}

function faces(css: string): Face[] {
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/g)].map(([, body = '']) => {
    const value = (property: string) =>
      new RegExp(`\\n\\s*${property}:\\s*([^;]+);`).exec(body)?.[1]?.replace(/\s+/g, ' ') ?? '';
    const src = /url\('([^']+)'\)/.exec(body)?.[1] ?? '';
    return {
      family: value('font-family').replaceAll("'", ''),
      src,
      subset: /-(latin(?:-ext)?)-/.exec(src)?.[1] ?? '',
      unicodeRange: value('unicode-range'),
    };
  });
}

/** The ranges that the package publishes for each subset, with the spacing of `fonts.css`. */
function publishedRanges(fontPackage: string): Record<string, string> {
  const path = require.resolve(`@fontsource-variable/${fontPackage}/unicode.json`);
  const ranges = JSON.parse(readFileSync(path, 'utf8')) as Record<string, string>;
  return Object.fromEntries(
    Object.entries(ranges).map(([subset, range]) => [subset, range.replaceAll(',', ', ')]),
  );
}

function covers(unicodeRange: string, character: string): boolean {
  const code = character.codePointAt(0) ?? -1;
  return unicodeRange.split(', ').some((range) => {
    const [first = '', last = first] = range.replace('U+', '').split('-');
    return code >= parseInt(first, 16) && code <= parseInt(last, 16);
  });
}

describe('fonts.css', () => {
  const declared = faces(FONTS_CSS);

  it('declares the latin and latin-ext subsets of each family, with the ranges of its package', () => {
    for (const [family, fontPackage] of Object.entries(FAMILIES)) {
      const ranges = publishedRanges(fontPackage);
      const own = declared.filter((face) => face.family === family);

      expect(own.map(({ subset }) => subset).sort()).toEqual(['latin', 'latin-ext']);
      for (const face of own) expect(face.unicodeRange).toBe(ranges[face.subset]);
    }
  });

  it('covers ş and ő in each family, so that they do not fall back to the next font', () => {
    for (const family of Object.keys(FAMILIES)) {
      const ranges = declared
        .filter((face) => face.family === family)
        .map((face) => face.unicodeRange);

      for (const character of ['ñ', 'ş', 'ő', 'Ł']) {
        expect(
          ranges.some((range) => covers(range, character)),
          `${family} ${character}`,
        ).toBe(true);
      }
    }
  });

  it('points Alacena Serif at Fraunces as published, with all its axes, and Figtree at its weights', () => {
    const files = Object.fromEntries(
      declared.map((face) => [`${face.family} ${face.subset}`, face.src]),
    );

    expect(files).toEqual({
      'Alacena Serif latin': '@fontsource-variable/fraunces/files/fraunces-latin-full-normal.woff2',
      'Alacena Serif latin-ext':
        '@fontsource-variable/fraunces/files/fraunces-latin-ext-full-normal.woff2',
      'Figtree latin': '@fontsource-variable/figtree/files/figtree-latin-wght-normal.woff2',
      'Figtree latin-ext': '@fontsource-variable/figtree/files/figtree-latin-ext-wght-normal.woff2',
    });
    for (const src of Object.values(files)) expect(() => require.resolve(src)).not.toThrow();
  });
});
