import { randomUUID } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import { drawingsOf } from '../../../../../src/shared/ui/atoms/recipe-photo/empty-plates';

const nameOf = (id: string) => {
  const { cloth, plate } = drawingsOf(id);
  return `${cloth} ${plate.src}`;
};

// D-NOPHOTO: it looks like chance, and it is always the same one for a recipe.
describe('the empty plate of a recipe without a photo', () => {
  it('is the same one every time, and does not change with a new version of the web', () => {
    const id = '7f1c2b9e-4d3a-4c55-9a40-0d1f6b8e2a11';

    expect(nameOf(id)).toBe(nameOf(id));
    expect(nameOf(id)).toContain('cloth-blue.svg');
    expect(nameOf(id)).toContain('plate-square.svg');
  });

  it('shares out the six plates on the three cloths among the recipes', () => {
    const times = new Map<string, number>();
    for (let n = 0; n < 9000; n += 1) {
      const name = nameOf(randomUUID());
      times.set(name, (times.get(name) ?? 0) + 1);
    }

    expect(times.size).toBe(18);
    // 500 each, more or less: seven standard deviations away is never chance.
    for (const [name, count] of times) {
      expect(count, name).toBeGreaterThan(345);
      expect(count, name).toBeLessThan(655);
    }
  });
});
