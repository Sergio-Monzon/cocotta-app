import { describe, expect, it } from 'vitest';

import { createDatabase } from '../../../src/shared/database/database.js';

describe('createDatabase', () => {
  it('builds Postgres queries without connecting, and its type knows no tables yet', async () => {
    const db = createDatabase('postgres://user:password@127.0.0.1:1/unused');

    // @ts-expect-error A table that the database type does not declare must not compile.
    const query = db.selectFrom('table_that_does_not_exist').selectAll().compile();

    // The double quotes come from the Postgres dialect.
    expect(query.sql).toBe('select * from "table_that_does_not_exist"');
    await db.destroy();
  });
});
