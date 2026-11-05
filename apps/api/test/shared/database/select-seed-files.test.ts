import { describe, expect, it } from 'vitest';

import { selectSeedFiles } from '../../../src/shared/database/seed-runner.js';

describe('selectSeedFiles', () => {
  it('keeps only the .sql files', () => {
    expect(selectSeedFiles(['README.md', '01-a.sql', 'notes.txt', '02-b.sql.bak'])).toEqual([
      '01-a.sql',
    ]);
  });

  it('orders by name, whatever order the file system returns them in', () => {
    expect(selectSeedFiles(['03-c.sql', '01-a.sql', '02-b.sql'])).toEqual([
      '01-a.sql',
      '02-b.sql',
      '03-c.sql',
    ]);
  });

  it('compares by character code, so the order does not depend on the machine locale', () => {
    expect(selectSeedFiles(['a.sql', 'B.sql', '10.sql', '9.sql'])).toEqual([
      '10.sql',
      '9.sql',
      'B.sql',
      'a.sql',
    ]);
  });

  it('returns nothing when no file is .sql', () => {
    expect(selectSeedFiles(['README.md'])).toEqual([]);
    expect(selectSeedFiles([])).toEqual([]);
  });
});
