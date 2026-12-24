import { describe, expect, it } from 'vitest';

import { COLLECTION_LIMITS, parseCollection } from '../../src/collection/collection.js';

const FIELDS = { name: 'Cenas rápidas', description: '', public: false };

describe('parseCollection (UXP-4)', () => {
  it('takes a collection with only a name', () => {
    expect(parseCollection(FIELDS)).toEqual({ ok: true, collection: FIELDS });
  });

  it('tidies its texts, and keeps the paragraphs of the description', () => {
    expect(
      parseCollection({
        name: '  Para \n el   horno ',
        description: ' Los domingos.\r\n\r\n\r\nSin prisa. ',
        public: true,
      }),
    ).toEqual({
      ok: true,
      collection: {
        name: 'Para el horno',
        description: 'Los domingos.\n\nSin prisa.',
        public: true,
      },
    });
  });

  it.each(['', '   ', '\u200B\u200D'])('asks for a name when it is %j', (name) => {
    expect(parseCollection({ ...FIELDS, name })).toEqual({
      ok: false,
      violations: [{ field: 'name', violation: 'missing' }],
    });
  });

  it('takes texts as long as their limit, where an emoji counts as one', () => {
    const name = '🍲'.repeat(COLLECTION_LIMITS.name);
    const description = 'ñ'.repeat(COLLECTION_LIMITS.description);
    expect(parseCollection({ ...FIELDS, name, description }).ok).toBe(true);
  });

  it('says at once every text that is too long', () => {
    expect(COLLECTION_LIMITS).toEqual({ name: 80, description: 300 });
    expect(
      parseCollection({ ...FIELDS, name: 'a'.repeat(81), description: 'a'.repeat(301) }),
    ).toEqual({
      ok: false,
      violations: [
        { field: 'name', violation: 'too_long' },
        { field: 'description', violation: 'too_long' },
      ],
    });
  });
});
