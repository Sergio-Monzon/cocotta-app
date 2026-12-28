import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import {
  charactersOf,
  cutTitleFont,
  fileNameOf,
  FONTS_FOLDER,
  SUBSETS,
} from '../build-title-font.mjs';

/** The table `tag` of a TrueType file, by the directory at its start. */
function tableOf(font, tag) {
  for (let entry = 12; entry < 12 + font.readUInt16BE(4) * 16; entry += 16) {
    if (font.toString('latin1', entry, entry + 4) !== tag) continue;
    const start = font.readUInt32BE(entry + 8);
    return font.subarray(start, start + font.readUInt32BE(entry + 12));
  }
  return undefined;
}

/** The axes that the font still has, from its table `fvar`. */
function axesOf(font) {
  const fvar = tableOf(font, 'fvar');
  if (fvar === undefined) return [];
  const [start, count, size] = [4, 8, 10].map((offset) => fvar.readUInt16BE(offset));
  return Array.from({ length: count }, (_, index) =>
    fvar.toString('latin1', start + index * size, start + index * size + 4),
  );
}

/** Whether the font draws `character`, by the segments of its table `cmap` (format 4). */
function draws(font, character) {
  const cmap = tableOf(font, 'cmap');
  const code = character.codePointAt(0);
  for (let record = 4; record < 4 + cmap.readUInt16BE(2) * 8; record += 8) {
    const table = cmap.subarray(cmap.readUInt32BE(record + 4));
    if (table.readUInt16BE(0) !== 4) continue;
    const segments = table.readUInt16BE(6);
    for (let segment = 0; segment < segments; segment += 2) {
      if (code > table.readUInt16BE(14 + segment)) continue;
      return code >= table.readUInt16BE(16 + segments + segment);
    }
  }
  return false;
}

describe('the font of the titles', () => {
  it.each(SUBSETS)('is what the tool cuts today, for %s', async (subset) => {
    const kept = readFileSync(join(FONTS_FOLDER, fileNameOf(subset)));

    expect(kept.equals(await cutTitleFont(subset)), 'Run `pnpm fonts:build`.').toBe(true);
  });

  it.each(SUBSETS)('keeps the optical size as its only axis, for %s', async (subset) => {
    expect(axesOf(await cutTitleFont(subset, 'truetype'))).toEqual(['opsz']);
  });

  // People write the titles: a missing character would come from another font in the middle of a word.
  it.each([
    ['latin', 'AZaz09 áéíóúüñçàèòïâêîôûäößøåæœÁÉÍÓÚÜÑÇ¿?¡!«»“”‘’…–—·ºª½¼¾€°%&@#*/()+−'],
    ['latin-ext', 'şŞőŐłŁğĞćčěřšžżźāēīūďľķņ'],
  ])('draws what the names of the dishes need, for %s', async (subset, characters) => {
    const font = await cutTitleFont(subset, 'truetype');

    expect([...characters].filter((character) => !draws(font, character))).toEqual([]);
    expect(draws(font, 'Ж')).toBe(false);
  });

  it('reads the ranges of CSS', () => {
    expect(charactersOf('U+0041-0043, U+00F1')).toBe('ABCñ');
  });
});
