// Cuts the font of the titles out of Fraunces: «Alacena Serif», the instance of its own that G1 asks for
// (ADR-0002). Every title of G1 is Fraunces at weight 600 with SOFT 100 and WONK 0, so those three axes
// are written into the file and only the optical size stays variable. It weighs about a quarter of the
// file with every axis, and the home page waits for it.
//
// `pnpm fonts:build` writes the two files, which are kept in the repository so that no build needs this
// tool. `tools/test/title-font.test.mjs` cuts them again and compares: a new version of Fraunces, or of
// `subset-font`, asks for a new cut.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

import subsetFont from 'subset-font';

const ROOT = join(import.meta.dirname, '..');
// Fraunces is a dependency of the web, which also publishes its license.
const require = createRequire(join(ROOT, 'apps/web/package.json'));

/** Where the web keeps the files. */
export const FONTS_FOLDER = join(ROOT, 'apps/web/src/shared/styles/fonts');

/** The subsets of `fonts.css`, as `@fontsource-variable/fraunces` names them. */
export const SUBSETS = ['latin', 'latin-ext'];

/** What every title has in common. The optical size is not here, so it stays an axis of the file. */
const PINNED = { wght: 600, SOFT: 100, WONK: 0 };

export const fileNameOf = (subset) => `alacena-serif-${subset}.woff2`;

/** Every character of a `unicode-range`, as a text. */
export function charactersOf(unicodeRange) {
  return unicodeRange
    .split(',')
    .flatMap((range) => {
      const [first, last = first] = range.trim().replace('U+', '').split('-');
      const start = Number.parseInt(first, 16);
      const length = Number.parseInt(last, 16) - start + 1;
      return Array.from({ length }, (_, index) => String.fromCodePoint(start + index));
    })
    .join('');
}

/** The cut of one subset, with every character that Fraunces publishes in it. */
export function cutTitleFont(subset, targetFormat = 'woff2') {
  const ranges = JSON.parse(
    readFileSync(require.resolve('@fontsource-variable/fraunces/unicode.json'), 'utf8'),
  );
  const published = readFileSync(
    require.resolve(`@fontsource-variable/fraunces/files/fraunces-${subset}-full-normal.woff2`),
  );
  return subsetFont(published, charactersOf(ranges[subset]), {
    targetFormat,
    variationAxes: PINNED,
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  mkdirSync(FONTS_FOLDER, { recursive: true });
  for (const subset of SUBSETS) {
    const font = await cutTitleFont(subset);
    writeFileSync(join(FONTS_FOLDER, fileNameOf(subset)), font);
    console.log(`${fileNameOf(subset)}: ${font.length} bytes`);
  }
}
